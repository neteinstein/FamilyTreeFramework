// Gera os dados da tab "Mapas" a partir dos lugares da árvore: nascimento (`pl`), onde viveram
// (`res`, que pode ter vários: "A; depois B") e óbito (`dl`):
//   src/data/lugares.json  lugar → { lat, lon, concelho } (e `aprox` se só se achou parte do nome)
//   src/data/lugares.json  fora de Portugal leva também `pais` (por exemplo "Brasil")
//   src/data/mapas.json    contorno de Portugal continental, dos Açores e da Madeira (`ilhas`), dos outros
//                          países usados (`paises`) e de cada concelho usado ([lon, lat])
// Só procura o que falta: os lugares que já estão em lugares.json não mudam (podem
// corrigir-se à mão). Corre com:  NODE_USE_ENV_PROXY=1 node scripts/mapas.mjs
// Fontes: Nominatim/OpenStreetMap (lugares e concelhos) e world-atlas/Natural Earth (país).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = p => path.join(root, 'src/data', p);
const readJson = (p, d) => (fs.existsSync(file(p)) ? JSON.parse(fs.readFileSync(file(p), 'utf8')) : d);
const UA = { 'user-agent': 'familytree-mapas/1.0', 'accept-language': 'pt' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const r3 = x => Math.round(x * 1000) / 1000;

let last = 0;
async function nominatim(endpoint, params) {
  const wait = last + 1100 - Date.now(); // regra do Nominatim: no máximo um pedido por segundo
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const u = new URL('https://nominatim.openstreetmap.org/' + endpoint);
  for (const [k, v] of Object.entries({ format: 'jsonv2', ...params })) u.searchParams.set(k, String(v));
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { headers: UA });
    if (r.ok) return r.json();
    await sleep(2000 * (i + 1));
  }
  throw new Error('Nominatim falhou: ' + u);
}

/** Douglas–Peucker num anel [[lon, lat], …]. */
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-12;
    let m = -1, md = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L;
      if (d > md) { md = d; m = i; }
    }
    if (md > tol) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const ring = (pts, tol) => {
  // Num anel fechado o primeiro e o último ponto coincidem: parte-se no ponto mais afastado do primeiro.
  let k = 0, kd = -1;
  pts.forEach(([x, y], i) => { const d = Math.hypot(x - pts[0][0], y - pts[0][1]); if (d > kd) { kd = d; k = i; } });
  const out = [];
  for (const [x, y] of [...simplify(pts.slice(0, k + 1), tol), ...simplify(pts.slice(k), tol)]) {
    const p = [r3(x), r3(y)], q = out[out.length - 1];
    if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p);
  }
  return out;
};
const polys = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

function inRing([x, y], r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const inside = (pt, rings) => rings.some(r => inRing(pt, r));

/** Países do Natural Earth (world-atlas): `scale` 10m ou 50m. Devolve nome → anéis exteriores [[lon, lat], …]. */
const atlas = {};
async function paisesAtlas(scale) {
  if (atlas[scale]) return atlas[scale];
  const r = await fetch(`https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-${scale}.json`);
  const topo = await r.json();
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
  const arc = i => (i < 0 ? arcs[~i].slice().reverse() : arcs[i]);
  const out = {};
  for (const g of topo.objects.countries.geometries) {
    if (!g.arcs) continue;
    out[g.properties?.name] = (g.type === 'Polygon' ? [g.arcs] : g.arcs).map(p => p[0].flatMap((a, k) => (k ? arc(a).slice(1) : arc(a))));
  }
  return (atlas[scale] = out);
}

/** Contorno de Portugal continental (Natural Earth 1:10m). */
async function portugal() {
  const rings = (await paisesAtlas('10m')).Portugal.slice();
  // Fica o polígono maior (o continente); Açores e Madeira vão para `ilhas`.
  const main = rings.sort((a, b) => b.length - a.length)[0];
  return [ring(main, 0.004)];
}

/** Açores (a oeste de 20° W) e Madeira (o resto fora do continente), Natural Earth 1:10m. */
async function ilhas() {
  const rings = (await paisesAtlas('10m')).Portugal.slice().sort((a, b) => b.length - a.length).slice(1);
  const out = { Açores: [], Madeira: [] };
  for (const r of rings) out[r[0][0] < -20 ? 'Açores' : 'Madeira'].push(ring(r, 0.002));
  return out;
}

// Países pelo nome em português, como aparecem no fim de `pl` (sem acentos e em minúsculas).
const FORA = new Set(['brasil', 'franca', 'espanha', 'angola', 'mocambique', 'cabo verde', 'sao tome e principe', 'guine-bissau', 'timor', 'timor-leste', 'estados unidos', 'eua', 'canada', 'venezuela', 'argentina', 'uruguai', 'africa do sul', 'alemanha', 'suica', 'luxemburgo', 'belgica', 'holanda', 'paises baixos', 'reino unido', 'inglaterra', 'italia', 'india', 'macau', 'australia']);
// Nome do país no Nominatim (em português) → nome no Natural Earth, pelo código ISO.
const ISO = { br: 'Brazil', fr: 'France', es: 'Spain', ao: 'Angola', mz: 'Mozambique', cv: 'Cabo Verde', st: 'São Tomé and Principe', gw: 'Guinea-Bissau', tl: 'Timor-Leste', us: 'United States of America', ca: 'Canada', ve: 'Venezuela', ar: 'Argentina', uy: 'Uruguay', za: 'South Africa', de: 'Germany', ch: 'Switzerland', lu: 'Luxembourg', be: 'Belgium', nl: 'Netherlands', gb: 'United Kingdom', it: 'Italy', in: 'India', mo: 'Macao', au: 'Australia' };
/** Contorno de um país estrangeiro (Natural Earth 1:50m, simplificado), ou null. */
async function paisShape(nome, cc, mapas) {
  if (mapas.paises[nome]) return mapas.paises[nome];
  const rings = (await paisesAtlas('50m'))[ISO[cc]];
  if (!rings) { console.warn(`Sem contorno para ${nome} (${cc}): acrescenta-o ao ISO em scripts/mapas.mjs`); return null; }
  return (mapas.paises[nome] = rings.filter(r => r.length > 8).map(r => ring(r, 0.03)).filter(r => r.length > 3));
}

/** Limite do concelho (boundary com place_rank 14 no Nominatim), ou null. */
const notFound = new Set();
async function concelhoShape(name, mapas) {
  if (mapas.concelhos[name]) return mapas.concelhos[name];
  if (notFound.has(name)) return null;
  const res = await nominatim('search', { q: name + ', Portugal', limit: 10, polygon_geojson: 1, polygon_threshold: 0.001 });
  const hit = res.find(x => x.category === 'boundary' && x.place_rank === 14 && norm(x.name) === norm(name));
  if (!hit) { notFound.add(name); return null; }
  return (mapas.concelhos[name] = polys(hit.geojson).map(p => ring(p[0], 0.0015)));
}

const tree = readJson('tree.json');
const lugares = readJson('lugares.json', {});
const mapas = readJson('mapas.json', { _fonte: '', portugal: null, concelhos: {} });
mapas.paises = mapas.paises || {};
mapas._fonte = 'Contornos: Portugal, ilhas e outros países de Natural Earth (world-atlas); concelhos de OpenStreetMap (Nominatim), © contribuidores do OpenStreetMap, ODbL. Gerado por scripts/mapas.mjs.';
if (!mapas.portugal) mapas.portugal = await portugal();
if (!mapas.ilhas) mapas.ilhas = await ilhas();

// Um campo pode ter mais de um lugar ("A; depois B"). A página parte-os da mesma maneira (mapPl no app.js).
const partes = s => String(s || '').split(';').map(x => x.replace(/^\s*depois\s+/, '').trim()).filter(Boolean);
const usados = [...new Set(tree.people.flatMap(p => [...partes(p.pl), ...partes(p.res), ...partes(p.dl)]))].sort();
for (const pl of usados) {
  if (lugares[pl]) continue;
  // "(por confirmar)" e outras notas entre parênteses não entram na pesquisa.
  const parts = pl.replace(/\([^)]*\)/g, '').split(',').map(s => s.trim()).filter(Boolean);
  const fora = parts.length > 1 && FORA.has(norm(parts[parts.length - 1]));
  let hit = null, used = 0;
  for (let k = 0; k < parts.length && !hit && !fora; k++) {
    const res = await nominatim('search', { q: parts.slice(k).join(', ') + ', Portugal', limit: 1, addressdetails: 1, countrycodes: 'pt' });
    if (res[0]) { hit = res[0]; used = k; }
  }
  // Fora de Portugal (por exemplo "…, São Paulo, Brasil"): procura-se sem limitar o país.
  if (!hit && fora) {
    for (let k = 0; k < parts.length - 1 && !hit; k++) {
      const res = await nominatim('search', { q: parts.slice(k).join(', '), limit: 1, addressdetails: 1 });
      if (res[0] && res[0].address?.country_code !== 'pt') { hit = res[0]; used = k; }
    }
    if (hit) {
      const a = hit.address, pais = a.country || parts[parts.length - 1];
      await paisShape(pais, a.country_code, mapas);
      // O "concelho" de um lugar estrangeiro é a cidade (ou o estado) e o país.
      const cid = a.city || a.town || a.municipality || a.state || parts[parts.length - 2];
      lugares[pl] = { lat: r3(Number(hit.lat)), lon: r3(Number(hit.lon)), concelho: cid + ', ' + pais, pais, ...(used ? { aprox: parts.slice(used).join(', ') } : {}) };
      console.log(`${pl} → ${lugares[pl].lat}, ${lugares[pl].lon} · ${lugares[pl].concelho}${used ? ' · aproximado por "' + lugares[pl].aprox + '"' : ''}`);
      continue;
    }
  }
  if (!hit) { console.warn('Sem resultado: ' + pl); continue; }
  const p = [Number(hit.lon), Number(hit.lat)], a = hit.address || {};
  const cands = [...new Set([...parts.slice(1).reverse(), parts[0], a.municipality, a.city, a.town, a.village, a.county].filter(Boolean))];
  let concelho = null;
  for (const c of cands) {
    const shape = await concelhoShape(c, mapas);
    if (shape && inside(p, shape)) { concelho = c; break; }
  }
  // Um nome sozinho ("São Martinho") só conta se for o próprio concelho: há muitos lugares com o mesmo nome.
  if (parts.length === 1 && concelho !== parts[0]) { console.warn(`Ambíguo, fica sem coordenadas: ${pl} (acrescenta-o à mão em lugares.json)`); continue; }
  // Nos Açores e na Madeira, sem concelho, fica o nome da ilha.
  if (!concelho && (p[0] < -20 || p[1] < 34)) concelho = parts.find(x => /^ilha\b/i.test(x)) || parts[0];
  lugares[pl] = { lat: r3(p[1]), lon: r3(p[0]), concelho: concelho || parts[parts.length - 1], ...(used ? { aprox: parts.slice(used).join(', ') } : {}) };
  console.log(`${pl} → ${lugares[pl].lat}, ${lugares[pl].lon} · concelho ${lugares[pl].concelho}${concelho ? '' : ' (por confirmar)'}${used ? ' · aproximado por "' + lugares[pl].aprox + '"' : ''}`);
}
// Concelhos usados que ainda não têm contorno (por exemplo, corrigidos à mão).
for (const c of new Set(Object.values(lugares).filter(l => !l.pais).map(l => l.concelho))) await concelhoShape(c, mapas);
// Lugares que já ninguém usa em `pl`, `res` ou `dl` (por exemplo, depois de corrigir a grafia) saem.
for (const k of Object.keys(lugares)) if (!usados.includes(k)) { console.log('Já não é usado: ' + k); delete lugares[k]; }
// Só ficam os contornos dos concelhos e dos países usados.
const vivos = new Set(Object.values(lugares).map(l => l.concelho));
for (const c of Object.keys(mapas.concelhos)) if (!vivos.has(c)) delete mapas.concelhos[c];
const paisesUsados = new Set(Object.values(lugares).map(l => l.pais).filter(Boolean));
for (const c of Object.keys(mapas.paises)) if (!paisesUsados.has(c)) delete mapas.paises[c];

const sorted = o => Object.fromEntries(Object.keys(o).sort((a, b) => a.localeCompare(b, 'pt')).map(k => [k, o[k]]));
fs.writeFileSync(file('lugares.json'), JSON.stringify(sorted(lugares), null, 2) + '\n');
const c = sorted(mapas.concelhos);
const obj = o => !Object.keys(o).length ? '{}' : '{\n' + Object.keys(o).map(k => '    ' + JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n') + '\n  }';
fs.writeFileSync(file('mapas.json'),
  '{\n  "_fonte": ' + JSON.stringify(mapas._fonte) + ',\n  "portugal": ' + JSON.stringify(mapas.portugal) +
  ',\n  "ilhas": ' + obj(mapas.ilhas) + ',\n  "paises": ' + obj(sorted(mapas.paises)) + ',\n  "concelhos": ' + obj(c) + '\n}\n');
console.log(`mapas: ${Object.keys(lugares).length} lugares, ${Object.keys(c).length} concelhos`);
