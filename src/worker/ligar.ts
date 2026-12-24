// Ligar árvores entre duas instalações.
//
//   convite:<token>  URL + password que o administrador dá a outra família (KV, com prazo ou permanente)
//   liga:<id>        uma ligação; dá a cada lado um segredo para ler a árvore do outro
//   retrato:<id>     a última cópia lida da árvore do outro lado
//
// Os pedidos entre instalações são de Worker para Worker, por baixo de /p/ligar (o Access deixa passar /p).
// A ligação é sempre dos dois lados: quem se liga envia a sua árvore no mesmo pedido, e quem corta apaga o seu lado e avisa o outro.
import { Hono } from 'hono';
import type { Context } from 'hono';
import { HOST, ORIGIN, TOKEN } from './config';
import { comuns } from './comuns';
import type { Comum, Decisoes } from './comuns';
import { limpa, opcoes, retrato, vista } from './fora';
import type { Arvore, Opcoes } from './fora';
import { html, json, readJson, txt } from './http';
import { TITULO0, TREE, exists, filtra, renderLigada } from './page';
import { appendLog, getConfig, getEdits, randomToken } from './store';
import type { AppEnv, Tree } from './types';

interface Convite { hash: string; op: Opcoes; by: string; at: string; exp?: string; falhas?: number; ate?: number }
export interface Liga {
  id: string; origem: string; titulo: string;
  /** Id desta ligação do outro lado e o segredo que lá apresentamos. */
  rid: string; chave: string;
  /** Hash do segredo que o outro lado apresenta aqui. */
  hash: string;
  sal: string; op: Opcoes; familia: boolean; convite?: string; by: string; at: string; lido?: string; dec: Decisoes; cortada?: string;
}

const MAX = 5e6, ESPERA = 8000, FALHAS = 10, BLOQUEIO = 15 * 60e3, GRACA = 5 * 60e3;
export const PRAZOS = [1, 24, 168, 720, 0]; // horas; 0 = permanente
const ALFA = 'abcdefghjkmnpqrstuvwxyz23456789';
const now = () => new Date().toISOString();

async function sha(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
}
function igual(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return !d;
}
/** Password gerada (quase 80 bits): por não ser escolhida por ninguém, um hash simples com o token como sal chega. */
function novaPassword() {
  let s = '';
  while (s.length < 16) { const [b] = crypto.getRandomValues(new Uint8Array(1)); if (b < 248) s += ALFA[b % 31]; }
  return s.match(/.{4}/g)!.join('-');
}
const normPw = (p: unknown) => String(p ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);

/** O endereço de outra instalação: só https, com nome de domínio público, sem porta nem credenciais. null se não servir. */
export function origemSegura(u: unknown): URL | null {
  let x: URL;
  try { x = new URL(String(u).trim()); } catch { return null; }
  const h = x.hostname;
  if (x.protocol !== 'https:' || x.port || x.username || x.password || h.length > 253 || h === HOST) return null;
  if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?$/.test(h) || /(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(h)) return null;
  return x;
}

/** Lê JSON até MAX bytes; null se for maior ou não for JSON. */
async function lerJson(r: Request | Response): Promise<Record<string, unknown> | null> {
  const rd = r.body?.getReader();
  if (!rd) return null;
  const dec = new TextDecoder();
  let n = 0, s = '';
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX) { await rd.cancel(); return null; }
    s += dec.decode(value, { stream: true });
  }
  try { const o: unknown = JSON.parse(s + dec.decode()); return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : null; } catch { return null; }
}
const envia = (url: string, body: unknown, chave?: string) => fetch(url, {
  method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(ESPERA), body: JSON.stringify(body),
  headers: { 'content-type': 'application/json', ...(chave ? { authorization: 'Bearer ' + chave } : {}) },
});

const getLiga = (kv: KVNamespace, id: string) => kv.get<Liga>('liga:' + id, 'json');
const putLiga = (kv: KVNamespace, l: Liga) => kv.put('liga:' + l.id, JSON.stringify(l));
const getRetrato = (kv: KVNamespace, id: string) => kv.get<Arvore>('retrato:' + id, 'json');
async function todas<T>(kv: KVNamespace, prefix: string): Promise<[string, T][]> {
  const { keys } = await kv.list({ prefix });
  return (await Promise.all(keys.map(async k => [k.name.slice(prefix.length), await kv.get<T>(k.name, 'json')] as [string, T | null]))).filter((x): x is [string, T] => !!x[1]);
}
async function meu(kv: KVNamespace, op: Opcoes, sal: string) {
  return retrato(await getEdits(kv), op, sal, (await getConfig(kv)).titulo || TITULO0);
}
/** O outro lado já não tem a ligação: apaga a cópia e os segredos e deixa só o aviso para o administrador. */
async function fechada(kv: KVNamespace, l: Liga) {
  await kv.delete('retrato:' + l.id);
  await putLiga(kv, { ...l, chave: '', hash: '', cortada: now(), familia: false, dec: { sim: [], nao: [] } });
  await appendLog(kv, { ligacao: 'cortada pelo outro lado', origem: l.origem, at: now() });
}
/** Corta deste lado (logo) e avisa o outro. Se ele não responder, descobre sozinho quando voltar a ler. */
async function corta(kv: KVNamespace, l: Liga): Promise<boolean> {
  await kv.delete('liga:' + l.id);
  await kv.delete('retrato:' + l.id);
  if (l.cortada) return true;
  try { return (await envia(l.origem + '/p/ligar/l/' + l.rid, { op: 'cortar' }, l.chave)).ok; } catch { return false; }
}
/** Volta a ler a árvore do outro lado. 'cortada' se ele já cortou; 'falhou' se não responde (fica a última cópia). */
async function atualiza(kv: KVNamespace, l: Liga): Promise<'ok' | 'falhou' | 'cortada'> {
  try {
    const r = await envia(l.origem + '/p/ligar/l/' + l.rid, { op: 'ler' }, l.chave);
    if (r.status === 410) {
      // Uma ligação acabada de criar pode ainda não se ver em todos os servidores do outro lado (KV).
      if (Date.now() - Date.parse(l.at) < GRACA) return 'falhou';
      await fechada(kv, l);
      return 'cortada';
    }
    const t = r.ok ? limpa((await lerJson(r))?.arvore) : null;
    if (!t) return 'falhou';
    const novo = JSON.stringify(t), velho = await kv.get('retrato:' + l.id);
    if (novo !== velho) await kv.put('retrato:' + l.id, novo);
    // `lido` só se grava de hora a hora: o KV tem um limite de escritas.
    if (novo !== velho || !l.lido || Date.now() - Date.parse(l.lido) > 3600e3) await putLiga(kv, Object.assign(l, { lido: now(), titulo: t.titulo }));
    return 'ok';
  } catch { return 'falhou'; }
}

// ---- Entre instalações, sem login (/p/ligar) ------------------------------

export const ligarFora = new Hono<AppEnv>();
const RECUSA = 'URL ou password errados, convite expirado ou demasiadas tentativas (espera 15 minutos).';

ligarFora.get('/:t{[0-9a-f]{32}}', () => html(
  '<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Convite para ligar árvores</title></head>' +
  '<body style="font:17px/1.6 system-ui;max-width:36em;margin:auto;padding:40px 20px"><h1 style="font-size:1.5em">Convite para ligar árvores</h1><p>Este endereço não se abre no browser. Copia-o e, na tua árvore, vai a <b>Configurações → Ligar árvores → Ligar a outra árvore</b>. Precisas também da password que te deram.</p></body></html>'));

ligarFora.post('/:t{[0-9a-f]{32}}', async c => {
  const kv = c.env.DATA, t = c.req.param('t'), k = 'convite:' + t, cv = await kv.get<Convite>(k, 'json');
  const b = await lerJson(c.req.raw);
  if (!cv || !b || (cv.exp && Date.parse(cv.exp) <= Date.now()) || (cv.ate && cv.ate > Date.now())) return txt(RECUSA, 403);
  const guarda = (n: Convite) => kv.put(k, JSON.stringify(n), cv.exp ? { expiration: Math.max(Math.ceil(Date.parse(cv.exp) / 1000), Math.ceil(Date.now() / 1000) + 61) } : undefined);
  if (!igual(await sha(t + ':' + normPw(b.password)), cv.hash)) {
    const falhas = (cv.falhas || 0) + 1;
    await guarda({ ...cv, falhas: falhas >= FALHAS ? 0 : falhas, ate: falhas >= FALHAS ? Date.now() + BLOQUEIO : undefined });
    return txt(RECUSA, 403);
  }
  const o = origemSegura(b.origem), arv = limpa(b.arvore);
  if (!o || !arv || !TOKEN.test(String(b.id)) || !/^[0-9a-f]{64}$/.test(String(b.chave))) return txt('Pedido inválido.', 400);
  if (cv.falhas) await guarda({ ...cv, falhas: 0 });
  const id = randomToken(), chave = randomToken() + randomToken(), sal = randomToken();
  const l: Liga = { id, origem: o.origin, titulo: arv.titulo, rid: String(b.id), chave: String(b.chave), hash: await sha(chave), sal, op: cv.op, familia: false, convite: t, by: cv.by, at: now(), lido: now(), dec: { sim: [], nao: [] } };
  await kv.put('retrato:' + id, JSON.stringify(arv));
  await putLiga(kv, l);
  await appendLog(kv, { ligacao: 'criada pelo convite', origem: l.origem, at: l.at });
  return json({ id, chave, arvore: await meu(kv, cv.op, sal) });
});

ligarFora.post('/l/:id{[0-9a-f]{32}}', async c => {
  const kv = c.env.DATA, l = await getLiga(kv, c.req.param('id')), b = await readJson(c.req.raw);
  const chave = (c.req.header('authorization') || '').replace(/^Bearer /, '');
  if (!l || l.cortada || !igual(await sha(chave), l.hash)) return json({ cortada: true }, 410);
  if (b?.op === 'ler') return json({ arvore: await meu(kv, l.op, l.sal) });
  if (b?.op === 'cortar') { await fechada(kv, l); return json({ ok: true }); }
  return txt('Pedido inválido.', 400);
});
ligarFora.all('*', () => txt('Não encontrado.', 404));

// ---- Com login ------------------------------------------------------------

export const ligar = new Hono<AppEnv>();
type C = Context<AppEnv>;

/** As pessoas em comum e a árvore deles, sem o que quem entrou não pode ver: nem as nossas pessoas ocultas, nem as deles que lhes correspondem. */
async function paraVer(c: C, l: Liga, deles: Arvore): Promise<{ arvore: Arvore; lista: Comum[] }> {
  const lista = comuns({ people: vista(await getEdits(c.env.DATA)), couples: TREE.couples }, deles, l.dec), oc = c.var.oc;
  if (!oc.size) return { arvore: deles, lista };
  const fora = new Set(lista.filter(x => oc.has(x.l)).map(x => x.r));
  return { arvore: { ...deles, ...filtra(deles as unknown as Tree, deles.people.map(p => p.id).filter(x => !fora.has(x))) } as unknown as Arvore, lista: lista.filter(x => !oc.has(x.l)) };
}
const podeVer = (c: C, l: Liga | null): l is Liga => !!l && !l.cortada && (c.var.pm.admin || l.familia);

/** As árvores ligadas que quem entrou pode ver, com as pessoas em comum (sem pedidos à outra instalação). */
ligar.get('/api/ligadas', async c => {
  const out = [];
  for (const [id, l] of await todas<Liga>(c.env.DATA, 'liga:')) {
    if (!podeVer(c, l)) continue;
    const t = await getRetrato(c.env.DATA, id);
    if (!t) continue;
    const { arvore, lista } = await paraVer(c, l, t), nm = new Map(arvore.people.map(p => [p.id, p.n]));
    out.push({ id, titulo: l.titulo, host: new URL(l.origem).host, comuns: lista.map(x => ({ ...x, nome: nm.get(x.r) })) });
  }
  return json(out);
});

ligar.get('/ligada/:id{[0-9a-f]{32}}', async c => {
  const kv = c.env.DATA, l = await getLiga(kv, c.req.param('id'));
  if (!podeVer(c, l)) return txt('Esta árvore não está ligada.', 404);
  const estado = await atualiza(kv, l);
  if (estado === 'cortada') return txt('A ligação a esta árvore foi cortada pelo outro lado.', 410);
  const t = await getRetrato(kv, l.id);
  if (!t) return txt('Não foi possível ler esta árvore.', 502);
  const { arvore, lista } = await paraVer(c, l, t), nomes = new Map(vista(await getEdits(kv)).map(p => [p.id, p.n]));
  if (!arvore.people.some(p => p.n)) return txt('Não há ninguém para mostrar nesta árvore.', 404);
  const vivos = new Set(arvore.people.map(p => p.id)), melhor = lista.find(x => x.certeza !== 'possivel');
  return html(renderLigada(arvore, {
    root: melhor ? melhor.r : vivos.has(arvore.raiz) ? arvore.raiz : arvore.people.find(p => p.n)!.id,
    liga: { id: l.id, titulo: l.titulo, host: new URL(l.origem).host, lido: l.lido || l.at, velha: estado === 'falhou', admin: c.var.pm.admin, comuns: lista.map(x => ({ ...x, nome: nomes.get(x.l) })) },
  }));
});

// Daqui para baixo, só o administrador.
const soAdmin = async (c: C, next: () => Promise<void>) => { if (!c.var.pm.admin) return txt('Sem permissão.', 403); await next(); };
for (const p of ['/api/convites', '/api/convites/*', '/api/ligacoes', '/api/ligacoes/*']) ligar.use(p, soAdmin);

/** Antes de confirmar: o que o outro lado passa a ver. */
ligar.get('/api/ligacoes/previa', async c => {
  const t = await meu(c.env.DATA, opcoes(c.req.query()), 'previa'), com = t.people.filter(p => p.n);
  return json({ n: com.length, vivos: com.filter(p => p.vivo).length, sem: t.people.length - com.length, nomes: com.map(p => p.n) });
});

ligar.get('/api/ligacoes', async c => {
  const kv = c.env.DATA, conv = await todas<Convite>(kv, 'convite:'), ligs = await todas<Liga>(kv, 'liga:');
  return json({
    convites: conv.filter(([, v]) => !v.exp || Date.parse(v.exp) > Date.now()).map(([t, v]) => ({ t, url: ORIGIN + '/p/ligar/' + t, at: v.at, exp: v.exp || null, op: v.op, n: ligs.filter(([, l]) => l.convite === t && !l.cortada).length })).sort((a, b) => b.at.localeCompare(a.at)),
    ligacoes: ligs.map(([id, l]) => ({ id, titulo: l.titulo, host: new URL(l.origem).host, at: l.at, lido: l.lido || null, op: l.op, familia: l.familia, cortada: l.cortada || null })).sort((a, b) => b.at.localeCompare(a.at)),
  });
});

ligar.post('/api/convites', async c => {
  const kv = c.env.DATA, b = await readJson(c.req.raw), h = Number(b?.prazo);
  if (!b || !PRAZOS.includes(h)) return txt('Prazo inválido.', 400);
  const op = opcoes(b);
  if (!(await meu(kv, op, 'previa')).raiz) return txt('Com estas escolhas não há ninguém para partilhar.', 400);
  const t = randomToken(), password = novaPassword(), exp = h ? new Date(Date.now() + h * 3600e3).toISOString() : undefined;
  const cv: Convite = { hash: await sha(t + ':' + normPw(password)), op, by: c.var.email, at: now(), exp };
  await kv.put('convite:' + t, JSON.stringify(cv), h ? { expirationTtl: h * 3600 } : undefined);
  await appendLog(kv, { ligacao: 'convite criado', by: c.var.email, at: cv.at });
  return json({ t, url: ORIGIN + '/p/ligar/' + t, password, exp: exp || null });
});

/** Revogar um convite corta também as ligações feitas com ele. */
ligar.delete('/api/convites/:t{[0-9a-f]{32}}', async c => {
  const kv = c.env.DATA, t = c.req.param('t');
  await kv.delete('convite:' + t);
  let avisados = true;
  for (const [, l] of await todas<Liga>(kv, 'liga:')) if (l.convite === t && !l.cortada && !(await corta(kv, l))) avisados = false;
  await appendLog(kv, { ligacao: 'convite revogado', by: c.var.email, at: now() });
  return json({ ok: true, avisados });
});

ligar.post('/api/ligacoes', async c => {
  const kv = c.env.DATA, b = await readJson(c.req.raw), u = origemSegura(b?.url), m = u && /^\/p\/ligar\/([0-9a-f]{32})\/?$/.exec(u.pathname);
  if (!b || !u || !m) return txt('Este URL não é um convite para ligar árvores.', 400);
  if ((await todas<Liga>(kv, 'liga:')).some(([, l]) => l.origem === u.origin && !l.cortada)) return txt('Já estás ligado a esta árvore.', 409);
  const op = opcoes(b), id = randomToken(), chave = randomToken() + randomToken(), sal = randomToken(), arvore = await meu(kv, op, sal);
  if (!arvore.raiz) return txt('Com estas escolhas não há ninguém para partilhar.', 400);
  let r: Response, o: Record<string, unknown> | null;
  try {
    r = await envia(u.origin + '/p/ligar/' + m[1], { password: normPw(b.password), origem: ORIGIN, id, chave, arvore });
    o = r.ok ? await lerJson(r) : null;
  } catch { return txt('A outra árvore não respondeu. Tenta daqui a pouco.', 502); }
  if (r.status === 403) return txt(RECUSA, 400);
  const deles = limpa(o?.arvore);
  if (!o || !deles || !TOKEN.test(String(o.id)) || !/^[0-9a-f]{64}$/.test(String(o.chave))) return txt('A resposta da outra árvore não se percebe. Pode ter uma versão diferente.', 502);
  const l: Liga = { id, origem: u.origin, titulo: deles.titulo, rid: String(o.id), chave: String(o.chave), hash: await sha(chave), sal, op, familia: false, by: c.var.email, at: now(), lido: now(), dec: { sim: [], nao: [] } };
  await kv.put('retrato:' + id, JSON.stringify(deles));
  await putLiga(kv, l);
  await appendLog(kv, { ligacao: 'criada', origem: l.origem, by: c.var.email, at: l.at });
  return json({ ok: true, id, titulo: l.titulo });
});

/** Quem vê a árvore ligada e o que partilhamos com ela. */
ligar.post('/api/ligacoes/:id{[0-9a-f]{32}}', async c => {
  const l = await getLiga(c.env.DATA, c.req.param('id')), b = await readJson(c.req.raw);
  if (!l || l.cortada) return txt('Esta árvore não está ligada.', 404);
  if (!b || (b.familia !== undefined && typeof b.familia !== 'boolean')) return txt('Pedido inválido.', 400);
  if (typeof b.familia === 'boolean') l.familia = b.familia;
  if (b.vivos !== undefined || b.parte !== undefined) l.op = opcoes({ ...l.op, ...b });
  await putLiga(c.env.DATA, l);
  return json({ ok: true });
});

/** A mesma pessoa? ok: true (é), false (não é) ou null (volta ao que a página acha). */
ligar.post('/api/ligacoes/:id{[0-9a-f]{32}}/comum', async c => {
  const kv = c.env.DATA, l = await getLiga(kv, c.req.param('id')), b = await readJson(c.req.raw);
  if (!l || l.cortada) return txt('Esta árvore não está ligada.', 404);
  const r = String(b?.r), t = await getRetrato(kv, l.id);
  if (!b || !exists(b.l) || !t?.people.some(p => p.id === r) || ![true, false, null].includes(b.ok as boolean | null)) return txt('Pedido inválido.', 400);
  const par: [string, string] = [b.l, r], sem = (x: [string, string][]) => x.filter(y => y.join('|') !== par.join('|'));
  l.dec = { sim: sem(l.dec.sim), nao: sem(l.dec.nao) };
  if (b.ok === true) l.dec.sim = [...l.dec.sim.filter(x => x[0] !== par[0] && x[1] !== par[1]), par];
  if (b.ok === false) l.dec.nao.push(par);
  await putLiga(kv, l);
  return json({ ok: true });
});

ligar.delete('/api/ligacoes/:id{[0-9a-f]{32}}', async c => {
  const l = await getLiga(c.env.DATA, c.req.param('id'));
  if (!l) return json({ ok: true, avisados: true });
  const avisados = await corta(c.env.DATA, l);
  await appendLog(c.env.DATA, { ligacao: 'cortada', origem: l.origem, by: c.var.email, at: now() });
  return json({ ok: true, avisados });
});
