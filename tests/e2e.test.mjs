// A página no browser (Playwright), servida pelo Worker com dados fictícios.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ADMIN, FIXTURE, ROOT, TREE, USER, serve, setup } from './helpers.mjs';

let browser, ctx, server;
before(async () => {
  browser = await chromium.launch();
  ctx = await setup();
  server = await serve(ctx);
});
after(async () => { await server?.close(); await browser?.close(); });

/** Abre a página como `user`; p.errs junta os erros de JavaScript. */
async function open(user, url = '/', viewport = { width: 1300, height: 950 }) {
  server.user = user;
  const p = await browser.newPage({ viewport });
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(url.startsWith('/') ? server.url + url : url);
  await p.waitForSelector('#stage .p:not(.hid)');
  return p;
}
const done = async p => { assert.deepEqual(p.errs, [], 'erros de JavaScript'); await p.close(); };
// Clique direto na caixa: depois de esconder ou mostrar ramos, as caixas deslizam e um clique por posição pode acertar noutra pessoa.
const card = async (p, id) => { await p.locator(`#stage .p[data-id=${id}]`).evaluate(b => b.click()); return p.locator('#info').innerText(); };
/** Liga ou desliga uma opção do menu "Ver" (abre o menu, muda a opção e fecha-o com Esc). */
const ver = async (p, id, on) => {
  if (!(await p.locator('#verM').evaluate(m => m.open))) await p.click('#verM summary');
  await p.setChecked('#' + id, on);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#verM').evaluate(m => m.open), false, 'Esc fecha o menu');
};
/** Caixas à vista: id, posição no palco (px) e tamanho. */
const caixas = p => p.locator('#stage .p:not(.hid)').evaluateAll(l => l.map(b => ({ id: b.dataset.id, l: parseFloat(b.style.left), t: parseFloat(b.style.top), w: b.offsetWidth, h: b.offsetHeight })));
/** Antepassados de id numa árvore, até max gerações, da mais próxima para a mais antiga. */
const ancsDe = (tree, id, max = 99) => {
  const pais = x => (tree.couples.find(c => c[2].includes(x)) || []).slice(0, 2).filter(Boolean);
  const out = new Set(); let nivel = [id];
  for (let g = 0; g < max && nivel.length; g++) { nivel = [...new Set(nivel.flatMap(pais))]; nivel.forEach(x => out.add(x)); }
  return [...out];
};
/** A família de exemplo com mais três gerações inventadas por cima dos avós (bisavós, trisavós e tetravós): uma árvore
 *  grande o bastante para abrir recolhida e ter os três tamanhos de caixa. Devolve a árvore e o endereço da página. */
function arvoreFunda() {
  const tree = structuredClone(TREE), avos = ancsDe(TREE, 'ana', 2).concat(ancsDe(TREE, 'rui', 2)).filter(id => TREE.people.find(q => q.id === id).r === 3);
  // Tira os antepassados do exemplo acima dos avós: aqui cada avô recebe três gerações completas.
  const fica = new Set(tree.people.filter(q => q.r >= 3).map(q => q.id));
  tree.people = tree.people.filter(q => fica.has(q.id));
  tree.couples = tree.couples.filter(c => fica.has(c[0]));
  tree.cas = Object.fromEntries(Object.entries(tree.cas).filter(([k]) => k.split('|').every(x => fica.has(x))));
  let n = 0, linha = avos.map(id => tree.people.find(q => q.id === id)).sort((a, b) => a.x - b.x);
  for (let r = 2; r >= 0; r--) {
    const nova = [];
    for (const f of linha) {
      const pai = { id: 'z' + ++n, r, x: 0, s: f.s, rel: '', n: 'Antepassado ' + n, sh: 'Antepassado ' + n, g: 'm' };
      const mae = { id: 'z' + ++n, r, x: 0, s: f.s, rel: '', n: 'Antepassada ' + n, sh: 'Antepassada ' + n, g: 'f' };
      nova.push(pai, mae); tree.couples.push([pai.id, mae.id, [f.id]]);
    }
    nova.forEach((q, i) => { q.x = i - nova.length / 2; });
    tree.people.push(...nova); linha = nova;
  }
  const dir = path.join(ROOT, 'tests/.tmp'), file = path.join(dir, 'arvore-funda.html');
  const safe = o => JSON.stringify(o).replace(/</g, '\\u003c');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, fs.readFileSync(path.join(ROOT, 'dist/page.html'), 'utf8').replace('/*TREE*/null', () => safe(tree)));
  return { tree, url: pathToFileURL(file).href };
}
const field = (text, label) => (text.match(new RegExp(label + '\\n+(.*)')) || [])[1] || null;
const tabs = p => p.locator('[role=tab]').allInnerTexts();
// Configurações aparece a todos (tem o Exportar), mas a parte do administrador (título, acessos, links) só a ele.
const semAdm = async p => {
  assert.ok((await tabs(p)).includes('Configurações'));
  assert.ok(!(await tabs(p)).includes('Exportar'));
  assert.equal(await p.locator('#p-adm').count(), 0);
  assert.equal(await p.locator('#p-ex #exgo').count(), 1);
};

test('app.js não declara a mesma função duas vezes (a segunda substituía a primeira em silêncio)', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(path.join(ROOT, 'src/page/app.js'), 'utf8');
  const nomes = [...src.matchAll(/(?:^|[\s;{}])function\s+([A-Za-z0-9_$]+)\s*\(/g)].map(m => m[1]);
  const rep = [...new Set(nomes.filter((n, i) => nomes.indexOf(n) !== i))];
  assert.deepEqual(rep, []);
});

/** Linhas de um GEDCOM descarregado, e os registos: { '@Iid@': [linhas] }. */
const lerGed = async d => {
  const fs = await import('node:fs');
  const txt = fs.readFileSync(await d.path(), 'utf8'), reg = {};
  let k = '';
  for (const l of txt.split('\r\n')) { if (l[0] === '0') { k = l.split(' ')[1]; reg[k] = []; } reg[k].push(l); }
  return { txt, reg };
};
const baixa = async (p, sel) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); return { nome: d.suggestedFilename(), ...(await lerGed(d)) }; };

describe('publicar noutros sites (Configurações)', () => {
  const ANO = new Date().getFullYear(), porId = Object.fromEntries(TREE.people.map(q => [q.id, q]));
  // Vivos sem dúvida: nasceram há menos de 110 anos e não há nada sobre o óbito.
  const vivos = TREE.people.filter(q => q.b && ANO - +q.b.slice(0, 4) < 100 && !q.d && !q.dl && !q.ob && q.r >= 4);
  let p, ged;
  before(async () => {
    p = await open(ADMIN);
    await p.getByRole('tab', { name: 'Configurações' }).click();
    ged = await baixa(p, '#pubgo');
  });
  after(async () => done(p));

  test('fica no fundo das Configurações, com aviso, e nada é enviado', async () => {
    assert.equal(await p.locator('#p-ex .in > :last-child').getAttribute('id'), 'pubx');
    assert.match(await p.locator('#pubx .pubw').innerText(), /é publicá-la/);
    assert.equal(await p.locator('#pubs > div').count(), 7);
    for (const n of ['FamilySearch', 'Ancestry', 'MyHeritage', 'Geni', 'Geneanet', 'Findmypast', 'WikiTree']) assert.equal(await p.locator('#pubs h3', { hasText: n }).count(), 1, n);
    for (const a of await p.locator('#pubs a').evaluateAll(l => l.map(x => [x.href, x.target, x.rel]))) {
      assert.match(a[0], /^https:\/\//);
      assert.deepEqual(a.slice(1), ['_blank', 'noopener noreferrer']);
    }
    assert.equal(await p.locator('#pubx form, #pubx input[type=file]').count(), 0);
  });

  test('por omissão não leva vivos, nem menores, nem quem pode estar vivo', async () => {
    assert.equal(ged.nome, 'arvore-sem-vivos.ged');
    assert.ok(vivos.length > 3);
    for (const q of vivos) {
      assert.ok(!ged.reg['@I' + q.id + '@'], q.id + ' ficou de fora');
      if (q.n && q.n.split(' ').length > 2) assert.ok(!ged.txt.includes(q.n), 'nome de ' + q.id);
    }
    // Sem data nem óbito nas gerações recentes: na dúvida, conta como viva.
    for (const q of TREE.people.filter(x => x.r >= 4 && !x.d && !x.dl)) assert.ok(!ged.reg['@I' + q.id + '@'], q.id);
    // Cada pessoa do ficheiro tem óbito registado, ou é antiga.
    const ids = Object.keys(ged.reg).filter(k => k.startsWith('@I'));
    assert.ok(ids.length > 0);
    for (const k of ids) {
      const q = porId[k.slice(2, -1)];
      assert.ok(ged.reg[k].some(l => l.startsWith('1 DEAT')), k + ' vai como falecida');
      assert.ok(q.d || q.dl || !q.b || q.r === 3 || ANO - +q.b.slice(0, 4) >= 110, k);
    }
    assert.match(await p.locator('#pubct').innerText(), new RegExp('^No ficheiro: ' + ids.length + ' pessoas? '));
  });

  test('não leva nada de privado nem textos livres', async () => {
    for (const s of ['@example.test', ...Object.values(FIXTURE.moradas), ...Object.values(FIXTURE.profissoes)]) assert.ok(!ged.txt.includes(s), 'fuga: ' + s);
    assert.deepEqual([...new Set(ged.txt.split('\r\n').filter(l => /^\d (NOTE|CONC|CAUS|DSCR|EVEN|EMIG|BURI)/.test(l)))].filter(l => l !== '1 NOTE Ligação por confirmar.'), []);
  });

  test('é um GEDCOM 5.5.1 em UTF-8 com as ligações certas', async () => {
    assert.ok(ged.txt.startsWith('0 HEAD\r\n'));
    assert.ok(ged.txt.endsWith('0 TRLR'));
    for (const l of ['2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', '1 SUBM @U1@', '0 @U1@ SUBM']) assert.ok(ged.txt.includes('\r\n' + l + '\r\n'), l);
    for (const l of ged.txt.split('\r\n')) {
      assert.match(l, /^\d (@\w+@ )?[A-Z]+( |$)/);
      assert.ok(Buffer.byteLength(l) <= 255, l);
    }
    for (const [, x] of ged.txt.matchAll(/^\d (?:HUSB|WIFE|CHIL|FAMC|FAMS) (@\w+@)/gm)) assert.ok(ged.reg[x], x + ' existe');
  });

  test('"Pessoa viva": mantém as ligações, sem nome, datas nem casamento', async () => {
    await p.selectOption('#pubV', 'anon');
    const g = await baixa(p, '#pubgo');
    assert.equal(g.nome, 'arvore-vivos-sem-nome.ged');
    assert.equal(Object.keys(g.reg).filter(k => k.startsWith('@I')).length, TREE.people.length);
    const anon = Object.entries(g.reg).filter(([, l]) => l.includes('1 NAME Pessoa viva //'));
    for (const q of vivos) assert.ok(anon.some(([k]) => k === '@I' + q.id + '@'), q.id);
    for (const [k, l] of anon) for (const x of l) assert.match(x, /^(0 @I\w+@ INDI|1 NAME Pessoa viva \/\/|1 SEX [MF]|1 FAM[CS] @F\d+@)$/, k);
    const ids = new Set(anon.map(x => x[0]));
    for (const [k, l] of Object.entries(g.reg)) if (k.startsWith('@F') && l.some(x => /^1 (HUSB|WIFE)/.test(x) && ids.has(x.split(' ')[2]))) assert.ok(!l.includes('1 MARR'), k);
    await p.selectOption('#pubV', 'fora');
  });

  test('só os ramos marcados: sem falecidos não há nada para publicar', async () => {
    await p.selectOption('#pubQ', 'ramos');
    await p.click('#exclr');
    assert.equal(await p.locator('#pubgo').isDisabled(), true);
    assert.match(await p.locator('#pubct').innerText(), /não há nada para publicar/);
    await p.locator('#ex [data-ex$="|pais"]').first().check();
    assert.match(await p.locator('#pubct').innerText(), /./);
    await p.selectOption('#pubQ', '');
    assert.equal(await p.locator('#pubgo').isDisabled(), false);
  });
});

describe('página aberta diretamente (dist/preview.html)', () => {
  let p;
  before(async () => { p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1500, height: 1000 }); });
  after(async () => done(p));
  const ancs = (id, max = 99) => ancsDe(TREE, id, max);

  test('árvore pequena: abre toda à vista, sem "+N" nem botões de recolher', async () => {
    assert.equal(await p.locator('#stage .p:not(.hid)').count(), TREE.people.length);
    assert.equal(await p.locator('#stage .pil').count(), 0);
    assert.equal(await p.locator('#xall').isVisible(), false);
    assert.equal(await p.locator('#rec').isVisible(), false);
  });

  test('árvore grande: abre recolhida nos bisavós, "+N" abre um ramo por cima da caixa, "Recolher" volta atrás e "Expandir tudo" mostra toda a gente', async () => {
    const { tree, url } = arvoreFunda();
    const q = await open(null, url, { width: 1500, height: 1000 });
    const ger = Object.fromEntries(tree.people.map(x => [x.id, x.r]));
    const ids = () => q.locator('#stage .p:not(.hid)').evaluateAll(l => l.map(b => b.dataset.id));
    const i0 = await ids();
    assert.ok(i0.length < tree.people.length / 2, 'a maior parte da árvore começa recolhida: ' + i0.length);
    assert.deepEqual(i0.filter(id => ger[id] < 2), [], 'acima dos bisavós não se vê ninguém');
    for (const id of ['ana', 'rui', ...ancsDe(tree, 'ana', 3), ...ancsDe(tree, 'rui', 3)]) assert.ok(i0.includes(id), id + ' à vista');
    assert.equal(await q.locator('#xall').isVisible(), true);
    assert.equal(await q.locator('#rec').isVisible(), false);
    // Cada bisavô com antepassados tem um "+N" por cima, centrado na caixa.
    const pil = await q.locator('#stage .pil').evaluateAll(l => l.map(b => ({ id: b.dataset.open, n: Number(b.textContent.slice(1)), x: parseFloat(b.style.left), y: parseFloat(b.style.top) })));
    const cx = Object.fromEntries((await caixas(q)).map(c => [c.id, c]));
    assert.equal(pil.length, 16, 'um "+N" por bisavô');
    for (const b of pil) {
      assert.equal(ger[b.id], 2, b.id + ' é bisavô');
      assert.equal(b.n, 6, 'dois pais e quatro avós escondidos');
      assert.ok(Math.abs(b.x - (cx[b.id].l + cx[b.id].w / 2)) < 1 && b.y < cx[b.id].t, 'o "+N" fica por cima de ' + b.id);
    }
    // Abrir um ramo: aparecem os antepassados dessa pessoa, por cima da caixa, que não sai do sítio no ecrã.
    const um = pil[0], box = q.locator(`#stage .p[data-id="${um.id}"]`);
    await q.evaluate(id => center(id, false, true), um.id);
    await q.waitForTimeout(100);
    const b0 = await box.boundingBox();
    await q.locator(`#stage .pil[data-open="${um.id}"]`).click();
    const i1 = await ids();
    assert.deepEqual(i1.filter(id => !i0.includes(id)).sort(), ancsDe(tree, um.id).sort(), 'aparecem os antepassados desse bisavô, e só eles');
    assert.equal(await q.locator(`#stage .pil[data-open="${um.id}"]`).count(), 0, 'o "+N" desse ramo desaparece');
    assert.equal(await q.locator('#stage .pil').count(), pil.length - 1, 'os outros ramos continuam recolhidos');
    await q.waitForTimeout(350);
    const b1 = await box.boundingBox();
    assert.ok(Math.abs(b1.x - b0.x) < 3, `a caixa não foge para o lado: ${b0.x} → ${b1.x}`);
    assert.ok(b1.y >= b0.y - 3, 'os antepassados abrem por cima');
    // A escolha fica guardada na sessão.
    await q.reload();
    await q.waitForSelector('#stage .p:not(.hid)');
    assert.deepEqual((await ids()).sort(), i1.slice().sort(), 'depois de recarregar fica como estava');
    // Expandir tudo e voltar a recolher.
    await q.click('#xall');
    assert.equal(await q.locator('#stage .p:not(.hid)').count(), tree.people.length);
    assert.equal(await q.locator('#stage .pil').count(), 0);
    assert.equal(await q.locator('#xall').isVisible(), false);
    // As caixas encolhem com a geração: três tamanhos, e todas as de uma geração têm o mesmo.
    const c = Object.fromEntries((await caixas(q)).map(x => [x.id, x])), tam = {};
    for (const x of tree.people) (tam[x.r] ||= new Set()).add(c[x.id].w + 'x' + c[x.id].h);
    for (const [r, t] of Object.entries(tam)) assert.equal(t.size, 1, 'geração ' + r + ': ' + [...t]);
    assert.equal(new Set(Object.values(tam).map(t => [...t][0])).size, 3, 'três tamanhos de caixa');
    assert.ok(c.ana.w > c[ancsDe(tree, 'ana', 9).at(-1)].w, 'os mais antigos têm caixas mais pequenas');
    await q.click('#rec');
    assert.deepEqual((await ids()).sort(), i0.slice().sort(), '"Recolher" volta ao que se vê ao abrir');
    // Procurar alguém escondido abre o ramo dele.
    const longe = ancsDe(tree, 'rui', 9).at(-1);
    assert.ok(!i0.includes(longe));
    await q.evaluate(id => center(id), longe);
    assert.ok((await ids()).includes(longe), 'ir para uma pessoa recolhida mostra-a');
    await done(q);
  });

  test('desenho da árvore: casais lado a lado, cada filho por baixo dos pais e poucas linhas entre duas gerações', async () => {
    const c = Object.fromEntries((await caixas(p)).map(x => [x.id, x]));
    assert.equal(Object.keys(c).length, TREE.people.length);
    // Casais: na mesma linha, encostados (sem ninguém no meio), salvo quem casou mais de uma vez.
    const vezes = {};
    for (const [a, b] of TREE.couples) if (a && b) { vezes[a] = (vezes[a] || 0) + 1; vezes[b] = (vezes[b] || 0) + 1; }
    const longe = [];
    for (const [a, b] of TREE.couples) {
      if (!a || !b) continue;
      assert.equal(c[a].t, c[b].t, a + ' e ' + b + ' na mesma linha');
      const [e, d] = c[a].l < c[b].l ? [c[a], c[b]] : [c[b], c[a]];
      if (vezes[a] === 1 && vezes[b] === 1 && d.l - (e.l + e.w) > 20) longe.push(a + '+' + b);
    }
    assert.deepEqual(longe, []);
    // Filhos: sempre na linha de baixo; o casal central fica mesmo por baixo dos pais.
    for (const [a, , ks] of TREE.couples) for (const k of ks) assert.ok(c[k].t > c[a].t, k + ' por baixo de ' + a);
    for (const id of ['ana', 'rui']) {
      const pais = ancs(id, 1).map(x => c[x]), meio = (Math.min(...pais.map(x => x.l)) + Math.max(...pais.map(x => x.l + x.w))) / 2;
      const d = Math.round(c[id].l + c[id].w / 2 - meio);
      assert.ok(Math.abs(d) < 200, id + ' por baixo dos pais: ' + d + 'px');
    }
    // Linhas: entre duas gerações nunca passam mais de 10 faixas.
    const n = await p.evaluate(() => LNS.map(x => x ? x.n : 0));
    assert.ok(Math.max(...n) <= 10, 'faixas por intervalo: ' + n);
  });

  test('em cada geração um lado fica à esquerda do outro, com o casal central ao meio', async () => {
    const side = Object.fromEntries(TREE.people.map(q => [q.id, q.s]));
    const bs = await caixas(p), linhas = {};
    for (const c of bs) (linhas[c.t] ||= []).push(c);
    const bad = [];
    for (const l of Object.values(linhas)) {
      const P = l.filter(c => side[c.id] === 'p'), M = l.filter(c => side[c.id] === 'm');
      if (!P.length || !M.length) continue;
      const fim = Math.max(...P.map(c => c.l + c.w)), ini = Math.min(...M.map(c => c.l));
      if (fim > ini) bad.push(P.find(c => c.l + c.w === fim).id + ' > ' + M.find(c => c.l === ini).id);
    }
    assert.deepEqual(bad, []);
    const c = Object.fromEntries(bs.map(x => [x.id, x])), d = c.rui.l - (c.ana.l + c.ana.w);
    assert.ok(d >= 0 && d <= 20, 'a Ana e o Rui lado a lado: ' + d);
    assert.equal(await p.locator('#lsP').textContent(), TREE.config.lados.p, 'o nome de cada lado vem do config');
    assert.equal(await p.locator('#lsM').textContent(), TREE.config.lados.m);
    assert.ok(await p.locator('#lsP').isVisible() && await p.locator('#lsM').isVisible(), 'os dois lados têm nome por cima');
  });

  test('colunas das gerações: os nomes ficam sempre à esquerda, mesmo depois de deslizar a árvore para o lado', async () => {
    const x = () => p.locator('#gens .rl').first().evaluate(e => e.getBoundingClientRect().left);
    const x0 = await x();
    const andou = await p.evaluate(() => { const w = document.getElementById('wrap'), a = w.scrollLeft; w.scrollLeft = a > 200 ? 0 : w.scrollWidth; return Math.abs(w.scrollLeft - a); });
    assert.ok(andou > 100, 'a árvore deslizou para o lado: ' + andou);
    await p.waitForTimeout(100);
    assert.ok(Math.abs((await x()) - x0) < 1, 'a coluna das gerações não desliza');
    const nomes = await p.locator('#gens .rl').allInnerTexts();
    assert.ok(nomes.some(t => /avós/i.test(t)) && nomes.some(t => /pais/i.test(t)), nomes.join(', '));
    await p.evaluate(() => center('ana', false, true));
  });

  test('décadas de cada geração por baixo do nome: da década do mais velho da linha à do mais novo; o nome, a lista e o endereço ficam sem elas', async () => {
    // A mesma conta da página: nascimento, batismo ou ano aproximado; sem eles, o primeiro casamento (antes de 1900) menos 25 anos, com "c.".
    const r0 = Math.min(...TREE.people.map(q => q.r)), cas = {}, dec = y => Math.floor(y / 10) * 10;
    for (const [k, v] of Object.entries(TREE.cas)) { const y = +String(v).slice(0, 4); if (y && y < 1900) for (const id of k.split('|')) cas[id] = Math.min(cas[id] || y, y); }
    const esperado = r => {
      const L = TREE.people.filter(q => q.r - r0 === r && q.n).map(q => { const m = String(q.b || q.bap || q.cy || q.ca || '').match(/\d{4}/); return m ? [+m[0], 0] : cas[q.id] ? [cas[q.id] - 25, 1] : null; }).filter(Boolean);
      if (!L.length) return '';
      const a = L.reduce((m, x) => (x[0] < m[0] ? x : m)), b = L.reduce((m, x) => (x[0] > m[0] ? x : m)), da = dec(a[0]), db = dec(b[0]);
      return (a[1] || b[1] ? 'c. ' : da === db ? 'anos ' : '') + da + (da === db ? '' : '–' + db);
    };
    const ler = () => p.locator('#gens .rl').evaluateAll(l => l.map(x => ({ r: +x.dataset.r, n: x.querySelector('.rn').textContent, d: x.querySelector('.rd')?.textContent || '', h: x.querySelector('.rd')?.title || '' })));
    const L = await ler();
    assert.ok(L.some(x => x.d), 'há gerações com décadas');
    for (const x of L) {
      assert.equal(x.d, esperado(x.r), `décadas de ${x.n}`);
      if (x.d) assert.match(x.h, /^Nasceram (na década de \d{4}|entre as décadas de \d{4} e \d{4})( \(estimativa pelos casamentos\))?$/, x.h);
      assert.doesNotMatch(x.n, /\d{4}/, 'o nome fica sem as décadas');
    }
    // Com outra pessoa ao centro, o nome de cada linha muda e as décadas ficam.
    const centro = await p.locator('#egoSel').inputValue(), pai = TREE.couples.find(c => c[2].includes(centro))[0];
    await p.evaluate(id => setEgo(id, true), pai);
    const L2 = await ler();
    assert.notDeepEqual(L2.map(x => x.n), L.map(x => x.n), 'os nomes das gerações contam-se a partir de quem está ao centro');
    assert.deepEqual(L2.map(x => x.d), L.map(x => x.d), 'as décadas são as da linha, seja quem for que esteja ao centro');
    await p.evaluate(id => setEgo(id, true), centro);
    // Geração realçada: o endereço da página leva só o nome dela.
    const com = p.locator('#gens .rl:visible', { has: p.locator('.rd') }).first();
    await com.click();
    assert.equal(await p.locator('#gens .rl.on').count(), 1);
    assert.doesNotMatch(await p.evaluate(() => location.hash), /\d{4}/, 'endereço sem as décadas');
    await com.click();
    // Vista em lista: os títulos das gerações ficam só com o nome.
    await p.click('#vList');
    const tit = await p.locator('#list h3').allInnerTexts();
    assert.ok(tit.length && tit.every(t => !/\d{4}/.test(t)), tit.join(', '));
    await p.click('#vTree');
    // Com a árvore no tamanho mais pequeno, os nomes não passam uns por cima dos outros: onde não cabem as duas coisas, as décadas somem-se.
    const k = await p.locator('#stage').evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a);
    await p.evaluate(() => zoom(.4));
    const cx = await p.locator('#gens .rl:visible').evaluateAll(l => l.map(x => { const r = x.getBoundingClientRect(); return { t: r.top, b: r.bottom }; }).sort((a, b) => a.t - b.t));
    cx.forEach((c, i) => { if (i) assert.ok(c.t >= cx[i - 1].b - 1, 'os nomes das gerações não se sobrepõem'); });
    await p.evaluate(v => zoom(v), k);
    await p.evaluate(() => center('ana', false, true));
  });

  test('controlos numa linha: as opções estão no menu "Ver", o tamanho dentro da caixa da árvore e as legendas só quando se aplicam', async () => {
    assert.equal(await p.locator('#hlT').isVisible(), false, 'as opções começam dentro do menu');
    await p.click('#verM summary');
    for (const id of ['hlT', 'clT', 'incT', 'verT']) assert.equal(await p.locator('#' + id).isVisible(), true, id);
    await p.mouse.click(5, 5);
    assert.equal(await p.locator('#verM').evaluate(m => m.open), false, 'carregar fora fecha o menu');
    const t = await p.locator('.tools > *:visible').evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)));
    assert.ok(Math.max(...t) - Math.min(...t) < 8, 'tudo na mesma linha: ' + t);
    for (const id of ['zi', 'zo', 'fit', 'mini']) assert.ok(await p.locator('.tw #' + id).isVisible(), id + ' dentro da caixa da árvore');
    const esc = () => p.locator('#stage').evaluate(e => Math.round(new DOMMatrix(getComputedStyle(e).transform).a * 1000) / 1000);
    const z0 = await esc();
    await p.click('#zo');
    assert.ok((await esc()) < z0);
    await p.click('#zi');
    assert.equal(await esc(), z0);
    // Ajuda de cores: a legenda só aparece com a opção ligada.
    assert.equal(await p.locator('#clg').isVisible(), false);
    await ver(p, 'clT', true);
    assert.equal(await p.locator('.tw #clg').isVisible(), true);
    await ver(p, 'clT', false);
    assert.equal(await p.locator('#clg').isVisible(), false);
    // Árvore pequena: encolhe tudo e volta ao tamanho de antes.
    await ver(p, 'verT', true);
    assert.ok((await esc()) < z0);
    await ver(p, 'verT', false);
    assert.equal(await esc(), z0);
  });

  test('leque: cada anel tem fundo e as décadas por baixo da linha de base', async () => {
    await p.selectOption('#esq', 'leque');
    await p.waitForTimeout(800);
    const an = await p.locator('#esqC path.lqb').count();
    assert.ok(an > 0, 'há fundos nos anéis');
    assert.ok(await p.locator('#esqC text.lqy').count() >= 2, 'há décadas nos anéis');
    for (const t of await p.locator('#esqC .eq.meet title').allTextContents()) assert.match(t, /Aparece mais de uma vez/, t);
    await p.selectOption('#esq', '');
  });

  test('aniversários: "Só vivos" vem ligado, esconde quem já morreu e, desligado, mostra-os', async () => {
    await p.click('#t-bd');
    const mortos = () => p.locator('#bdm li:not(.wd)').filter({ hasText: '† ' }).count();
    assert.equal(await p.isChecked('#bdVivos'), true, 'ligado por omissão');
    assert.equal(await mortos(), 0);
    for (const t of await p.locator('#bdm li.wd').allInnerTexts()) assert.ok(!t.includes('† '), t);
    await p.uncheck('#bdVivos');
    const todos = await mortos();
    assert.ok(todos > 0, 'há falecidos na lista dos meses');
    await p.check('#bdVivos');
    assert.equal(await mortos(), 0);
    await p.click('#t-arvore');
  });

  test('imprimir a árvore em A0, com o esquema de cores escolhido, e depois repor', async () => {
    await p.evaluate(() => { window.__print = window.print; window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    const st = () => p.evaluate(() => [[...document.querySelectorAll('style')].some(s => /@page\{size:(1189mm 841mm|841mm 1189mm)/.test(s.textContent)), document.documentElement.classList.contains('prt-pb'), document.getElementById('clT').checked]);
    const antes = (await st())[2];
    for (const [cor, pb, lig] of [['lado', false, false], ['lig', false, true], ['pb', true, false]]) {
      await p.click('#t-ex');
      await p.selectOption('#prtCor', cor);
      await p.click('#prt');
      await p.waitForFunction(n => window.__printed === n, ['lado', 'lig', 'pb'].indexOf(cor) + 1);
      assert.deepEqual(await st(), [true, pb, lig], cor);
      await p.evaluate(() => dispatchEvent(new Event('afterprint')));
      assert.deepEqual(await st(), [false, false, antes], cor + ' depois de imprimir');
    }
    await p.evaluate(() => { window.print = window.__print; });
    await p.click('#t-arvore');
  });

  test('abrir a ficha de cada pessoa não dá erros de JavaScript', async () => {
    const erros = [];
    const h = e => erros.push(e.message);
    p.on('pageerror', h);
    for (const q of TREE.people) {
      if (!(await p.locator(`#stage .p[data-id="${q.id}"]`).count())) continue;
      const antes = erros.length;
      await card(p, q.id);
      if (erros.length > antes) erros[erros.length - 1] = q.id + ': ' + erros[erros.length - 1];
    }
    p.off('pageerror', h);
    assert.deepEqual(erros, []);
  });

  test('antepassados comuns: marcados onde os ramos se cruzam, e a legenda só aparece com eles', async () => {
    // Os avós Freitas do Rui eram primos direitos; do lado da Ana nenhum ramo se cruza.
    for (const [ego, comuns] of [['ana', []], ['rui', ['adj', 'mfr']]]) {
      await p.selectOption('#egoSel', ego);
      assert.deepEqual(await p.locator('#stage .p.meet').evaluateAll(l => l.map(b => b.dataset.id).sort()), comuns, ego);
      assert.equal(await p.locator('#meetLg').isVisible(), comuns.length > 0, ego);
    }
    await p.selectOption('#egoSel', await p.locator('#egoSel option').first().getAttribute('value'));
  });

  // Esquemas: a escolha no topo da página muda só o desenho; a árvore completa continua a ser a de partida.
  const eqs = () => p.locator('#esqC .eq').evaluateAll(l => l.map(b => b.dataset.id));
  /** Cruzamentos entre linhas verticais e horizontais de ligações diferentes. */
  const cruzam = () => p.evaluate(() => {
    const H = [], V = [];
    document.querySelectorAll('#esqC .el').forEach((e, i) => {
      let x = 0, y = 0;
      for (const t of e.getAttribute('d').match(/[MHVh][^MHVh]*/g)) {
        const n = t.slice(1).trim().split(/\s+/).map(Number);
        if (t[0] === 'M') [x, y] = n;
        else if (t[0] === 'V') { V.push([i, x, Math.min(y, n[0]), Math.max(y, n[0])]); y = n[0]; }
        else { const z = t[0] === 'h' ? x + n[0] : n[0]; H.push([i, y, Math.min(x, z), Math.max(x, z)]); x = z; }
      }
    });
    return H.reduce((s, h) => s + V.filter(v => v[0] !== h[0] && v[1] > h[2] + 1 && v[1] < h[3] - 1 && h[1] > v[2] + 1 && h[1] < v[3] - 1).length, 0);
  });

  test('esquemas: a lista está no topo, começa na árvore completa e a escolha fica guardada', async () => {
    assert.equal(await p.locator('header #esq').inputValue(), '');
    assert.equal(await p.locator('#wrap').isVisible(), true);
    assert.deepEqual(await p.locator('#esq option').evaluateAll(l => l.map(o => o.value)), ['', 'foco', 'leque', 'corredores', 'ramo']);
    await p.selectOption('#esq', 'leque');
    assert.equal(await p.locator('#wrap').isVisible(), false);
    await p.reload();
    await p.waitForSelector('#esqC .eq');
    assert.equal(await p.locator('#esq').inputValue(), 'leque');
    await p.selectOption('#esq', '');
    assert.equal(await p.locator('#wrap').isVisible(), true);
    assert.equal(await p.locator('#esqV').isVisible(), false);
  });

  test('esquema Foco: 4 gerações, e os antepassados, o cônjuge e os irmãos abrem e fecham sem cruzar linhas', async () => {
    await p.selectOption('#egoSel', 'ana');
    await card(p, 'ana');
    await p.selectOption('#esq', 'foco');
    let ids = await eqs();
    for (const id of ancs('ana', 4)) assert.ok(ids.includes(id), id + ' à vista');
    assert.ok(ids.includes('rui'), 'o cônjuge ao lado');
    assert.equal(await cruzam(), 0);
    const pai = ancs('rui', 1)[0];
    assert.ok(!ids.includes(pai), 'os pais do cônjuge começam fechados');
    await p.locator('#esqC [data-abre="rui"]').click();
    assert.ok((await eqs()).includes(pai));
    for (const b of await p.locator('#esqC [data-irm]').evaluateAll(l => l.map(x => x.dataset.irm))) await p.locator(`#esqC [data-irm="${b}"]`).first().evaluate(x => x.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    assert.equal(await cruzam(), 0, 'com o cônjuge e os irmãos abertos');
    await p.locator('#esqC [data-fecha="rui"]').click();
    assert.ok(!(await eqs()).includes(pai));
    await p.selectOption('#esq', '');
  });

  test('esquema Leque: os antepassados em anéis, e carregar num abre a ficha', async () => {
    await p.selectOption('#esq', 'leque');
    const ids = await eqs();
    for (const id of ancs('ana')) assert.ok(ids.includes(id), id + ' no leque');
    assert.equal(await p.locator('#esqC .esqN').count(), 0, 'sem aviso de antepassados de fora');
    const avo = ancs('ana', 2).at(-1);
    await p.locator(`#esqC .eq[data-id="${avo}"]`).first().click();
    assert.equal(await p.locator('#esqC .eq.sel').first().getAttribute('data-id'), avo);
    assert.ok((await p.locator('#info h2').innerText()).length > 0);
    await p.selectOption('#esq', '');
  });

  test('esquema Corredores: todos os antepassados, cada um desenhado uma vez, sem linhas cruzadas', async () => {
    await p.selectOption('#esq', 'corredores');
    const um = await p.locator('#esqC .eq.cx:not(.dup)').evaluateAll(l => l.map(b => b.dataset.id));
    assert.equal(new Set(um).size, um.length, 'ninguém repetido fora dos atalhos');
    for (const id of ancs('ana')) assert.ok(um.includes(id), id);
    assert.equal(await cruzam(), 0);
    await p.selectOption('#esq', '');
  });

  test('esquema Um ramo: escolher o ramo, recuar com +N e voltar pelo caminho', async () => {
    // Num ecrã estreito são três gerações de cada vez.
    const vp = p.viewportSize();
    await p.setViewportSize({ width: 600, height: 900 });
    // O Tomás, porque a Ana só tem pais e avós no exemplo.
    await p.selectOption('#egoSel', 'tom');
    await p.selectOption('#esq', 'ramo');
    await p.locator('#esqTop .ech', { hasText: 'Todos' }).click();
    assert.equal((await eqs())[0], 'tom');
    const mais = p.locator('#esqC [data-rec]').first(), id = await mais.getAttribute('data-rec');
    await mais.click();
    assert.equal((await eqs())[0], id);
    await p.locator('#esqTop [data-vol="0"]').click();
    assert.equal((await eqs())[0], 'tom');
    await p.selectOption('#esq', '');
    await p.setViewportSize(vp);
    await p.selectOption('#egoSel', 'ana');
  });

  test('esquemas: quem não cabe no desenho tem aviso, e imprimir usa sempre a árvore completa', async () => {
    await p.selectOption('#esq', 'leque');
    const fora = 'rui';
    await p.fill('#q', TREE.people.find(x => x.id === fora).n);
    await p.locator(`#res [data-id="${fora}"]`).click();
    assert.equal(await p.locator('#esqMsg').isVisible(), true);
    await p.evaluate(() => { window.__p0 = window.print; window.print = () => { window.__vis = [getComputedStyle(document.getElementById('wrap')).display, document.getElementById('esqV').hidden]; }; });
    await p.click('#t-ex');
    await p.click('#prt');
    await p.waitForFunction(() => window.__vis);
    assert.deepEqual(await p.evaluate(() => window.__vis), ['block', true]);
    await p.evaluate(() => { dispatchEvent(new Event('afterprint')); window.print = window.__p0; });
    assert.equal(await p.locator('#esq').inputValue(), 'leque', 'depois de imprimir volta o esquema');
    await p.click('#t-arvore');
    await p.locator('#esqMsg [data-escl]').click();
    assert.equal(await p.locator('#esq').inputValue(), '');
    assert.equal(await p.locator('#wrap').isVisible(), true);
    await p.selectOption('#egoSel', 'ana');
  });

  test('realçar ligação: mostra quantas caixas ficaram realçadas ao lado do "Ver como"', async () => {
    const velho = TREE.people.reduce((a, b) => (b.r < a.r ? b : a));
    await card(p, velho.id);
    const n = await p.locator('#stage .p.onp:not(.hid)').count();
    assert.ok(n > 1, 'há caixas realçadas');
    assert.equal(await p.locator('#hlN').isVisible(), true);
    assert.equal(await p.locator('#hlN').innerText(), n + ' caixas realçadas');
    await ver(p, 'hlT', false);
    assert.equal(await p.locator('#hlN').isVisible(), false);
    await ver(p, 'hlT', true);
    assert.equal(await p.locator('#hlN').innerText(), n + ' caixas realçadas');
  });

  test('imprimir só um lado, numa folha à medida da árvore, e depois repor a árvore toda', async () => {
    await p.evaluate(() => { window.__print = window.print; window.print = () => { window.__printed = (window.__printed || 0) + 1; }; window.__printed = 0; });
    const vis = () => p.locator('#stage .p:not(.hid)').count();
    const antes = await vis();
    await p.click('#t-ex');
    assert.match((await p.locator('#prtPart option[value=m]').innerText()), /Só o lado/);
    await p.selectOption('#prtPart', 'm');
    await p.selectOption('#prtTam', 'real');
    await p.click('#prt');
    await p.waitForFunction(() => window.__printed === 1);
    const lado = TREE.people.filter(q => q.s === 'm' || q.s === 'k').length;
    assert.equal(await vis(), lado, 'só o lado escolhido e os filhos do casal');
    const pg = await p.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).find(t => /^@page\{size:/.test(t)));
    const [, w, h] = pg.match(/size:(\d+)mm (\d+)mm/).map(Number);
    assert.ok(w > 0 && h > 0 && !/1189mm|841mm/.test(pg), 'folha à medida, não A0: ' + pg);
    const x0 = await p.locator('#stage .p:not(.hid)').evaluateAll(l => Math.min(...l.map(b => parseFloat(b.style.left))));
    assert.ok(x0 < 200, 'encostado à esquerda: ' + x0);
    await p.evaluate(() => dispatchEvent(new Event('afterprint')));
    assert.equal(await vis(), antes);
    // Com os ascendentes da Ana escondidos, a árvore toda numa A0: o que se vê encosta-se à esquerda e ao cimo, sem gerações vazias.
    await p.click('#stage .p[data-id=ana]');
    await p.click('#info [data-up]');
    const visUp = await vis();
    assert.ok(visUp < antes, 'ascendentes escondidos');
    await p.click('#t-ex');
    await p.selectOption('#prtPart', ''); await p.selectOption('#prtTam', 'a0');
    await p.click('#prt');
    await p.waitForFunction(() => window.__printed === 2);
    await p.evaluate(() => dispatchEvent(new Event('beforeprint')));
    const y1 = await p.locator('#stage .p:not(.hid)').evaluateAll(l => Math.min(...l.map(b => parseFloat(b.style.top))));
    // Se a geração de cima tiver linhas paradas por falta de registos, há por cima dela a caixa a desfazer-se.
    const fimC = await p.locator('#stage .p:not(.hid) .fim').count();
    assert.ok(y1 < (fimC ? 180 : 120), 'sem gerações vazias por cima: ' + y1);
    const gs = await p.locator('#gens .rl:visible').count();
    assert.equal(gs, new Set((await caixas(p)).map(c => c.t)).size, 'um nome de geração por cada linha à vista');
    const x1 = await p.locator('#stage .p:not(.hid)').evaluateAll(l => Math.min(...l.map(b => parseFloat(b.style.left))));
    assert.ok(x1 < 200, 'encostado à esquerda: ' + x1);
    await p.evaluate(() => dispatchEvent(new Event('afterprint')));
    assert.equal(await vis(), visUp, 'os ascendentes continuam escondidos depois de imprimir');
    await p.click('#stage .p[data-id=ana]');
    await p.click('#info [data-up]');
    assert.equal(await vis(), antes);
    await p.evaluate(() => { window.print = window.__print; });
    await p.click('#t-arvore');
  });

  test('mostra toda a gente, sem caixas sobrepostas', async () => {
    assert.equal(await p.locator('#stage .p').count(), TREE.people.length);
    const bs = await caixas(p);
    assert.equal(bs.length, TREE.people.length);
    const o = [];
    bs.forEach((a, i) => bs.slice(i + 1).forEach(c => { if (a.t === c.t && a.l < c.l + c.w + 4 && c.l < a.l + a.w + 4) o.push(a.id + '/' + c.id); }));
    assert.deepEqual(o, []);
  });

  test('com ascendentes escondidos, a árvore encosta-se à esquerda', async () => {
    const vis = () => p.$$eval('#stage .p:not(.hid)', l => l.map(b => parseFloat(b.style.left)));
    const x00 = Math.min(...await vis());
    await p.click('#stage .p[data-id=ana]');
    await p.click('#info [data-up]');
    assert.equal(Math.min(...await vis()), x00, 'sem espaço vazio à esquerda');
    await p.click('#stage .p[data-id=ana]');
    await p.click('#info [data-up]');
    await p.keyboard.press('Escape');
  });

  test('o botão de ecrã completo põe a árvore no ecrã todo e volta atrás', async () => {
    const st = () => p.evaluate(() => ({ fs: document.fullscreenElement === document.querySelector('.tw') || document.querySelector('.tw').classList.contains('fsOn'), h: document.getElementById('wrap').offsetHeight, pr: document.getElementById('fsB').getAttribute('aria-pressed') }));
    const antes = await st();
    assert.equal(antes.fs, false);
    await p.click('#fsB');
    await p.waitForFunction(() => document.getElementById('fsB').getAttribute('aria-pressed') === 'true');
    const on = await st();
    assert.equal(on.fs, true);
    assert.equal(on.h, await p.evaluate(() => innerHeight));
    await p.click('#stage .p[data-id=ana]');
    assert.ok(await p.evaluate(() => document.getElementById('info').parentElement === document.querySelector('.tw')), 'a ficha aparece em ecrã completo');
    assert.ok(await p.locator('#info h2').isVisible());
    await p.click('#fsB');
    await p.waitForFunction(() => document.getElementById('fsB').getAttribute('aria-pressed') === 'false');
    assert.deepEqual(await st(), antes);
    assert.ok(await p.evaluate(() => document.getElementById('info').parentElement !== document.querySelector('.tw')), 'a ficha volta ao lugar');
  });

  test('sem login: sem edição, partilha nem a parte do administrador nas Configurações', async () => {
    await semAdm(p);
    const t = await card(p, 'car');
    assert.ok(!t.includes('Editar dados'));
    assert.ok(!t.includes('Partilhar este ramo'));
  });

  test('a ficha diz de onde vem cada apelido', async () => {
    await card(p, 'ana');
    const t = await p.locator('#info .sorig').innerText();
    assert.match(t, /Pacheco: Tiago Pacheco \(avô, n\. 1930\)/);
    assert.match(t, /Magalhães: .*o mais antigo conhecido até agora/);
  });

  test('ficha com casamento e pais', async () => {
    const t = await card(p, 'car');
    assert.match(t, /Casamento\n+20\/07\/1985 com Sílvia Pacheco/);
    assert.match(t, /Pais\n+Manuel T\. Magalhães e Maria G\. Coelho/);
  });

  test('fechar um ramo encolhe a árvore e Expandir tudo repõe', async () => {
    const width = () => p.evaluate(() => parseFloat(document.getElementById('stage').style.width));
    const w0 = await width();
    await card(p, 'bea');
    await p.click('[data-col=bea]');
    assert.ok((await p.locator('#stage .p.hid').count()) > 0);
    assert.ok((await width()) <= w0);
    await p.click('#xall');
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
    assert.equal(await width(), w0);
  });

  test('esconder ascendentes esconde pais e avós, mas não a pessoa nem o cônjuge', async () => {
    const t = await card(p, 'ana');
    assert.match(t, /Esconder ascendentes/);
    assert.match(t, /Esconder descendentes/);
    await p.click('[data-up=ana]');
    const st = await p.evaluate(() => {
      const hid = id => document.querySelector(`#stage .p[data-id="${id}"]`).classList.contains('hid');
      return { anc: ancOf('ana').map(hid), me: hid('ana'), sp: [hid('rui')] };
    });
    assert.ok(st.anc.length > 0 && st.anc.every(Boolean), 'ascendentes escondidos');
    assert.equal(st.me, false);
    assert.ok(st.sp.every(x => !x), 'cônjuge visível');
    assert.match(await p.locator('#info').innerText(), /Mostrar ascendentes/);
    await p.click('[data-up=ana]');
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
  });

  test('esconder ascendentes esconde também os ramos ao lado que só se ligam por eles', async () => {
    let n = 0;
    for (const e of ['ana', 'rui']) {
      await card(p, e);
      await p.click(`[data-up=${e}]`);
      const A = new Set(await p.evaluate(x => ancOf(x), e));
      const hid = await p.evaluate(() => [...document.querySelectorAll('#stage .p.hid')].map(b => b.dataset.id));
      // Irmãos dos ascendentes ligados só por "sibl" (sem pais na árvore) ficam escondidos.
      for (const [a, b] of TREE.sibl) if (A.has(a) !== A.has(b)) { const o = A.has(a) ? b : a; if (o === e) continue; n++; assert.ok(hid.includes(o), o + ' escondido'); }
      await p.click(`[data-up=${e}]`);
    }
    assert.ok(n > 0, 'há irmãos de ascendentes ligados só por sibl');
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
  });

  test('com ascendentes e descendentes escondidos fica só o quadrado com Expandir, que repõe os dois', async () => {
    await card(p, 'ana');
    await p.click('[data-up=ana]');
    await p.click('[data-col=ana]');
    const box = p.locator('#stage .p[data-id=ana]');
    assert.ok(await box.evaluate(b => b.classList.contains('col') && !b.classList.contains('hid')));
    assert.match(await box.innerText(), /Expandir/);
    await box.evaluate(b => b.click()); // a caixa pode ainda estar a deslizar para a posição nova
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
    assert.match(await p.locator('#info').innerText(), /Esconder ascendentes/);
  });

  test('tab Publicações: lista quem tem notícias, teses ou redes sociais e abre por pessoa', async () => {
    const reg = /(^|\.)(familysearch\.org|arquivos\.pt|tombo\.pt|auc\.uc\.pt|geneall\.net|geni\.com)$/;
    const host = u => new URL(u).hostname.replace(/^www\./, '');
    const com = TREE.people.filter(x => x.n && ((x.soc || []).length || (x.src || []).some(([, u]) => !reg.test(host(u)))));
    await p.click('#t-pub');
    assert.equal(await p.locator('#pub details').count(), com.length, 'uma linha por pessoa com publicações');
    const reg1 = TREE.people.find(x => x.n && (x.src || []).length && !com.includes(x));
    if (reg1) assert.equal(await p.locator(`#pub details[data-id=${reg1.id}]`).count(), 0, 'quem só tem registos não aparece');
    const x = com[0], d = p.locator(`#pub details[data-id=${x.id}]`);
    assert.ok(!(await d.evaluate(e => e.open)));
    await d.locator('summary').click();
    assert.ok(await d.evaluate(e => e.open));
    const links = [...(x.src || []).filter(([, u]) => !reg.test(host(u))), ...(x.soc || [])];
    assert.equal(await d.locator('a[target=_blank]').count(), links.length);
    assert.equal(await d.locator('a[target=_blank]').first().getAttribute('rel'), 'noopener');
    await p.click('#pubAll');
    assert.equal(await p.locator('#pub details[open]').count(), com.length, 'Abrir todas');
    assert.equal(await p.innerText('#pubAll'), 'Fechar todas');
    await p.click('#pubAll');
    assert.equal(await p.locator('#pub details[open]').count(), 0, 'Fechar todas');
    await d.locator('summary').click();
    await d.locator('[data-go]').click();
    assert.equal(await p.getAttribute('#t-arvore', 'aria-selected'), 'true', 'volta à árvore');
    assert.match(await p.locator('#info').innerText(), new RegExp(x.n.split(' ')[0]));
  });

  test('a ficha mostra a mini biografia, com as ligações a outras pessoas', async () => {
    const x = TREE.people.find(q => q.bio && /\[\[/.test(q.bio)) || TREE.people.find(q => q.bio);
    assert.ok(x, 'há pelo menos uma pessoa com bio');
    const t = await card(p, x.id);
    assert.match(t, /Biografia/);
    const limpo = x.bio.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1');
    assert.equal((await p.locator('#info .bio').innerText()).replace(/\s+/g, ' ').trim(), limpo.replace(/\s+/g, ' '));
    if (/\[\[/.test(x.bio)) assert.ok((await p.locator('#info .bio [data-go], #info .bio button, #info .bio a').count()) > 0, 'os nomes ligados são clicáveis');
  });

  test('tab Mapas: mapa de Portugal com zonas e um mapa para cada zona', async () => {
    await p.click('#t-map');
    const pins = await p.locator('#maps .map:first-of-type .pin').count();
    assert.ok(pins > 0, 'há zonas no mapa de Portugal');
    const zonas = await p.locator('#maps .map-z').count();
    assert.equal(zonas, await p.locator('#maps g.pin[data-zone]').count(), 'um mapa por zona, seja qual for o número de pessoas');
    assert.equal(await p.locator('#maps g.pin:not([data-zone])').count(), await p.locator('#maps .map-z .pin').count(), 'todos os círculos dos mapas gerais abrem uma zona');
    assert.ok((await p.locator('#maps .map-z .pin').count()) >= zonas);
    await p.click('#t-arvore');
  });

  test('tab Mapas: filtro só com os ascendentes ou só com os descendentes de uma pessoa', async () => {
    await p.click('#t-map');
    const n = async () => p.evaluate(() => [...document.querySelectorAll('#maps .map:first-of-type g.pin text')].reduce((a, t) => a + Number(t.textContent), 0));
    assert.deepEqual(await p.locator('#mapw option').evaluateAll(l => l.map(o => o.value)), ['a', 'd', ''], 'ascendentes, descendentes, todas');
    assert.equal(await p.inputValue('#mapw'), 'a', 'abre nos ascendentes da pessoa central');
    assert.equal(await p.inputValue('#mapp'), 'ana');
    await p.selectOption('#mapw', '');
    assert.ok(await p.locator('#mapl').isHidden(), 'com "todas as pessoas", o campo Pessoa esconde-se');
    const all = await n();
    await p.selectOption('#mapw', 'a');
    await p.selectOption('#mapp', 'man');
    const asc = await n();
    assert.ok(asc > 0 && asc < all, `ascendentes (${asc}) menos que todas (${all})`);
    assert.match(await p.locator('#maps').innerText(), /Ascendentes de /);
    await p.selectOption('#mapw', 'd');
    const des = await n();
    assert.ok(des > 0 && des < all && des !== asc, `descendentes (${des}) diferentes dos ascendentes (${asc}) e menos que todas`);
    assert.match(await p.locator('#maps').innerText(), /Descendentes de /);
    await p.selectOption('#mapw', '');
    assert.equal(await n(), all);
    await p.click('#t-arvore');
  });

  test('a ficha minimiza para uma linha e volta ao normal', async () => {
    await card(p, 'car');
    const h0 = await p.locator('#info').evaluate(b => b.getBoundingClientRect().height);
    await p.click('#info [data-win]');
    assert.ok(await p.locator('#info').evaluate(b => b.classList.contains('min')));
    const h1 = await p.locator('#info').evaluate(b => b.getBoundingClientRect().height);
    assert.ok(h1 < 80 && h1 < h0, `minimizada: ${h1}px (antes ${h0}px)`);
    await card(p, 'ana');
    assert.ok(await p.locator('#info').evaluate(b => b.classList.contains('min')), 'continua minimizada noutra pessoa');
    // Minimizada, um clique em qualquer sítio da linha abre-a.
    await p.click('#info h2');
    assert.ok(!(await p.locator('#info').evaluate(b => b.classList.contains('min'))));
  });

  test('tab Mapas: escolher onde nasceram, onde viveram, onde morreram ou todos os lugares', async () => {
    await p.click('#t-map');
    await p.selectOption('#mapw', '');
    const n = async () => p.evaluate(() => [...document.querySelectorAll('#maps .map:first-of-type g.pin text')].reduce((a, t) => a + Number(t.textContent), 0));
    assert.equal(await p.inputValue('#mapt'), 'n', 'abre em "onde nasceram"');
    const c = {};
    for (const [v, re] of [['n', /lugar de nascimento/], ['v', /lugar onde viveram/], ['m', /lugar de óbito/], ['t', /algum lugar/]]) {
      await p.selectOption('#mapt', v);
      c[v] = await n();
      assert.ok(c[v] > 0, `${v}: há pessoas no mapa`);
      assert.match(await p.locator('#map-sum').innerText(), re);
    }
    assert.ok(c.t >= Math.max(c.n, c.v, c.m), `todos os lugares (${c.t}) tem pelo menos tantas pessoas como cada um (${c.n}, ${c.v}, ${c.m})`);
    assert.ok((await p.locator('#maps .map-k').count()) > 0, 'em "todos os lugares", cada nome diz se a pessoa nasceu, viveu ou morreu ali');
    await p.selectOption('#mapt', 'n');
    assert.equal(await p.locator('#maps .map-k').count(), 0);
    assert.equal(await n(), c.n);
    await p.click('#t-arvore');
  });

  test('a pesquisa encontra e mostra uma pessoa escondida', async () => {
    await card(p, 'bea');
    await p.click('[data-col=bea]');
    await p.fill('#q', 'Duarte');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(200);
    assert.equal(await p.locator('#stage .p.hid').count(), 0);
  });
});

describe('linha do tempo e referências na ficha', () => {
  test('carregar num nome abre a ficha ao lado, sem sair da linha do tempo', async () => {
    const p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1400, height: 900 });
    await p.click('#t-tl');
    const btn = p.locator('#tl [data-go=hug]').first();
    await btn.scrollIntoViewIfNeeded();
    const y = await p.evaluate(() => scrollY);
    await btn.click();
    assert.ok(await p.locator('#p-tl').isVisible(), 'saiu da linha do tempo');
    assert.equal(await p.evaluate(() => scrollY), y, 'a página mexeu');
    assert.match(await p.locator('#tlinfo h2').innerText(), /Hugo Valente Pinto Lobo/);
    const card = await p.locator('#tlinfo').boundingBox(), name = await btn.boundingBox();
    assert.ok(card.x > name.x + name.width, 'a ficha devia estar à direita');
    // referência no texto: "Casado com a Marta"
    await p.click('#tlinfo [data-ref=marta]');
    assert.match(await p.locator('#tlinfo h2').innerText(), /Marta/);
    assert.ok(await p.locator('#p-tl').isVisible());
    await p.click('#tlinfo [data-go]');
    assert.ok(await p.locator('#p-arvore').isVisible(), '"Ver na árvore" devia abrir a árvore');
    assert.equal(await p.locator('#stage .p.sel').getAttribute('data-id'), 'marta');
    await done(p);
  });

  test('em ecrãs estreitos a ficha fica em cima, sem tapar o nome', async () => {
    const p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 390, height: 844 });
    await p.click('#t-tl');
    assert.ok(!(await p.locator('#tlinfo').isVisible()), 'sem ficha, não ocupa espaço');
    const btn = p.locator('#tl [data-go]').nth(30);
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await p.waitForTimeout(100);
    const card = await p.locator('#tlinfo').boundingBox(), name = await btn.boundingBox();
    assert.ok(card.y >= 0 && card.y < 5, 'a ficha devia estar no topo');
    assert.ok(name.y >= card.y + card.height, 'a ficha tapa o nome');
    await p.click('#tlinfo [data-tlx]');
    assert.ok(!(await p.locator('#tlinfo').isVisible()));
    await done(p);
  });

  test('na árvore, nomes nas notas e nos pais/filhos abrem a ficha dessa pessoa', async () => {
    const p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1400, height: 900 });
    await card(p, 'hug');
    await p.click('#info [data-ref=marta]');
    assert.match(await p.locator('#info h2').innerText(), /Marta/);
    await p.click('#info dd [data-ref=luis]');
    assert.match(await p.locator('#info h2').innerText(), /Luís/);
    // nome curto ambíguo não vira ligação: na Helena, "mãe do Tiago e da Inês" (o Tiago não é o marido)
    await card(p, 'hel');
    assert.equal(await p.locator('#info p:not(.bio) [data-ref=tia]').count(), 0);
    await done(p);
  });
});

describe('com login', () => {
  test('cada pessoa abre centrada em si', async () => {
    for (const [email, id] of [['luis@example.test', 'luis'], ['marta@example.test', 'marta'], ['nuno@example.test', 'nuno']]) {
      const p = await open(email);
      assert.equal(await p.locator('#egoSel').inputValue(), id, email);
      await done(p);
    }
  });

  test('administrador: separador Configurações, moradas, emails e profissões', async () => {
    const p = await open(ADMIN);
    assert.ok((await tabs(p)).includes('Configurações'));
    assert.equal(await p.locator('#p-ex #p-adm').count(), 1, 'a parte do administrador está dentro das Configurações');
    const t = await card(p, 'ana');
    assert.equal(field(t, 'Morada'), FIXTURE.moradas.ana);
    assert.equal(field(t, 'Profissão'), FIXTURE.profissoes.ana);
    assert.ok(t.includes('admin@example.test'));
    await p.click('#info [data-ed]');
    assert.equal(await p.locator('#edf [name=pf]').count(), 1);
    await p.keyboard.press('Escape');
    await p.getByRole('tab', { name: 'Configurações' }).click();
    await p.waitForSelector('#adm tbody tr');
    assert.equal(await p.locator('#adm tbody tr').count(), FIXTURE.comAcesso.length);
    // Título do site: muda já na página e fica guardado; vazio volta ao de origem
    const orig = await p.locator('header h1').innerText();
    await p.fill('#cfgTi', 'Família de Teste');
    await p.click('#cfgT button');
    await p.waitForFunction(() => document.getElementById('cfgTs').textContent === 'Guardado.');
    assert.equal(await p.locator('header h1').innerText(), 'Família de Teste');
    assert.equal(await p.title(), 'Família de Teste');
    await p.reload(); await p.waitForSelector('#stage .p:not(.hid)');
    assert.equal(await p.locator('header h1').innerText(), 'Família de Teste');
    await p.getByRole('tab', { name: 'Configurações' }).click();
    await p.fill('#cfgTi', '');
    await p.click('#cfgT button');
    await p.waitForFunction(() => document.getElementById('cfgTs').textContent === 'Guardado.');
    assert.equal(await p.locator('header h1').innerText(), orig);
    await done(p);
  });

  test('utilizador normal: sem a parte do administrador, moradas nem profissões', async () => {
    const p = await open(USER);
    await semAdm(p);
    const t = await card(p, 'ana');
    assert.equal(field(t, 'Morada'), null);
    assert.equal(field(t, 'Profissão'), null);
    await p.click('#info [data-ed]');
    assert.equal(await p.locator('#edf [name=pf]').count(), 0);
    await done(p);
  });

  test('editar pela página', async () => {
    const p = await open(USER);
    await card(p, 'nuno');
    await p.click('#info [data-ed]');
    await p.fill('#edf [name=pl]', 'Estremoz');
    await p.fill('#edf [name=res]', 'Évora');
    assert.equal(await p.locator('#edf [name=dl]').count(), 1, 'há campo para onde morreu');
    await p.click('#edf button[type=submit]');
    await p.waitForTimeout(300);
    assert.equal(ctx.DATA.json('edits').nuno.pl, 'Estremoz');
    assert.equal(ctx.DATA.json('edits').nuno.res, 'Évora');
    await p.reload();
    const t = await card(p, 'nuno');
    assert.equal(field(t, 'Nasceu em'), 'Estremoz');
    assert.match(t, /(Vive|Viveu) em\s+Évora/);
    await done(p);
  });

  test('partilhar um ramo: a página do link mostra só essas pessoas', async () => {
    const p = await open(USER);
    await card(p, 'ana');
    await p.click('#info [data-sh]');
    assert.deepEqual(await p.locator('#shf select[name=ttl] option').allInnerTexts(), ['1 hora', '8 horas', '24 horas', '7 dias']);
    const count = async () => Number((await p.locator('#shn').innerText()).match(/\d+/)[0]);
    const down = await count();
    await p.check('input[name=dir][value=cima]');
    assert.ok((await count()) > down);
    await p.check('input[name=dir][value=baixo]');
    assert.equal(await count(), down);
    await p.selectOption('#shf select[name=ttl]', '8');
    await p.click('#shf button[type=submit]');
    const link = await p.inputValue('#shu');
    assert.match(link, /\/p\/[0-9a-f]{32}$/);
    await done(p);

    const q = await open(null, link.replace(/^https?:\/\/[^/]+/, ''));
    assert.equal(await q.locator('#stage .p').count(), down);
    await semAdm(q);
    await done(q);
  });

  test('ramos fechados pelo administrador começam fechados para essa pessoa', async () => {
    const p = await open(ADMIN);
    await p.click('#t-ex');
    await p.locator('[data-fe="rui@example.test"]').click();
    await p.check('#fef input[value=bea]');
    await p.click('#fef button[type=submit]');
    await p.waitForTimeout(300);
    assert.match(await p.locator('[data-fe="rui@example.test"]').innerText(), /Beatriz/);
    await done(p);

    const q = await open('rui@example.test');
    assert.deepEqual(await q.locator('#stage .p.col').evaluateAll(l => l.map(b => b.dataset.id)), ['bea']);
    await q.locator('#stage .p[data-id=bea]').click();
    await q.reload();
    await q.waitForSelector('#stage .p:not(.hid)');
    assert.equal(await q.locator('#stage .p.col').count(), 0, 'o que a pessoa abriu fica aberto na sessão');
    await done(q);
    await ctx.fetchAs(ADMIN, '/api/admin', { method: 'POST', json: { email: 'rui@example.test', perm: 'fechar', ids: [] } });
  });

  test('ramos ocultos pelo administrador não aparecem a essa pessoa', async () => {
    const p = await open(ADMIN);
    await p.click('#t-ex');
    await p.locator('[data-oc="rui@example.test"]').click();
    assert.equal(await p.locator('#fef input[value=fer]').count(), 0, 'um ramo com o casal central não se pode ocultar');
    await p.check('#fef input[value=marta]');
    await p.click('#fef button[type=submit]');
    await p.waitForFunction(() => document.querySelector('[data-oc="rui@example.test"]')?.dataset.v === 'marta');
    assert.equal(await p.locator('[data-oc="rui@example.test"]').count(), 1);
    assert.equal(await p.locator('[data-oc="' + ADMIN + '"]').count(), 0, 'o administrador vê sempre tudo');
    await done(p);

    const q = await open('rui@example.test');
    for (const id of ['hug', 'marta', 'mat']) assert.equal(await q.locator(`#stage .p[data-id=${id}]`).count(), 0, id);
    assert.equal(await q.locator('#stage .p').count(), TREE.people.length - 3);
    for (const e of ['foco', 'leque', 'corredores', 'ramo', '']) await q.selectOption('#esq', e);
    for (const t of await q.locator('[role=tab]').all()) await t.click();
    await done(q);
    await ctx.fetchAs(ADMIN, '/api/admin', { method: 'POST', json: { email: 'rui@example.test', perm: 'ocultar', ids: [] } });
  });

  test('os administradores adicionam e removem pessoas nas Configurações', async () => {
    const p = await open(ADMIN), N = 'nova@example.test';
    await p.click('#t-ex');
    await p.waitForSelector('#adm table');
    assert.equal(await p.locator('#adm [data-rm="' + ADMIN + '"]').count(), 0);
    assert.equal(await p.locator('input[data-u="' + ADMIN + '"][data-k=admin]').isDisabled(), true);
    await p.fill('#admE', N);
    await p.selectOption('#admP', 'marta');
    await p.click('#admN button');
    await p.waitForSelector('#adm [data-rm="' + N + '"]');
    assert.match(await p.locator('#admS').innerText(), /regra "Família"/);
    await p.check('input[data-u="' + N + '"][data-k=admin]');
    await p.waitForFunction(n => document.querySelector('input[data-u="' + n + '"][data-k=moradas]')?.disabled, N);
    assert.equal(await p.locator('input[data-u="' + N + '"][data-k=moradas]').isChecked(), true, 'um administrador fica com tudo');
    const q = await open(N);
    await q.click('#t-ex');
    await q.waitForSelector('#adm table');
    await done(q);
    server.user = ADMIN;
    await p.click('#adm [data-rm="' + N + '"]');
    await p.waitForFunction(n => !document.querySelector('#adm [data-rm="' + n + '"]'), N);
    await done(p);
    const r = await open('silvia@example.test');
    await r.click('#t-ex');
    assert.equal(await r.locator('#adm, #admN').count(), 0, 'quem não é administrador não vê os acessos');
    await done(r);
  });

  test('quem não tem "Ver tudo" só vê a família direta, e o administrador pode dar-lha', async () => {
    const n = async e => {
      const q = await open(e);
      const c = await q.locator('#stage .p').count();
      for (const x of ['foco', 'leque', 'corredores', 'ramo', '']) await q.selectOption('#esq', x);
      for (const t of await q.locator('[role=tab]').all()) await t.click();
      await done(q);
      return c;
    };
    // Todas as pessoas com email, para a página abrir sem erros também a quem não vê o casal central.
    for (const e of Object.keys(FIXTURE.pessoas)) {
      const c = await n(e), central = ['ana', 'rui'].includes(FIXTURE.pessoas[e]);
      assert.ok(central ? c === TREE.people.length : c > 1 && c < TREE.people.length, e + ': ' + c);
    }
    const p = await open(ADMIN), cx = p.locator('input[data-u="silvia@example.test"][data-k=tudo]');
    await p.click('#t-ex');
    assert.equal(await cx.isChecked(), false);
    assert.equal(await p.locator('input[data-u="rui@example.test"][data-k=tudo]').isChecked(), true);
    await cx.check();
    await p.waitForFunction(() => !document.querySelector('input[data-u="silvia@example.test"][data-k=tudo]').disabled);
    await done(p);
    assert.equal(await n('silvia@example.test'), TREE.people.length);
    await ctx.fetchAs(ADMIN, '/api/admin', { method: 'POST', json: { email: 'silvia@example.test', perm: 'tudo', on: false } });
  });
});

describe('no telemóvel (ecrã estreito e de toque)', () => {
  let ctx, p;
  before(async () => {
    ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(pathToFileURL(path.join(ROOT, 'dist/preview.html')).href);
    await p.waitForSelector('#stage .p:not(.hid)');
    await p.locator('.tools').evaluate(e => e.scrollIntoView());
  });
  after(async () => { assert.deepEqual(p.errs, [], 'erros de JavaScript'); await ctx.close(); });
  /** Retângulo de um elemento no ecrã. */
  const ret = sel => p.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; });
  const escala = () => p.locator('#stage').evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a);

  test('controlos em duas linhas, sem o botão dos atalhos de teclado, e nada sai para fora do ecrã', async () => {
    assert.equal(await p.locator('#keys').isVisible(), false, 'sem teclado não há botão de atalhos');
    assert.equal(await p.locator('#q').getAttribute('placeholder'), 'Procurar pessoa');
    const linhas = await p.locator('.tools > *:visible').evaluateAll(l => [...new Set(l.map(e => Math.round(e.getBoundingClientRect().top / 10)))].length);
    assert.equal(linhas, 2, 'pesquisa e "Ir para…" numa linha, os botões na outra');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390, 'a página não desliza para o lado');
    await p.tap('#verM summary');
    const m = await ret('#verM .vmb');
    assert.ok(m.l >= 0 && m.r <= 390, `o menu "Ver" cabe no ecrã: ${m.l}–${m.r}`);
    await p.keyboard.press('Escape');
  });

  test('por cima do desenho ficam só os botões: "Ver como", a contagem e as legendas ficam numa faixa por baixo da árvore', async () => {
    const w = await ret('#wrap'), f = await ret('.tbar'), e = await ret('.ego'), z = await ret('.dock');
    assert.ok(f.t >= w.b - 1, 'a faixa fica por baixo da caixa da árvore');
    assert.ok(e.t >= w.b && e.r <= 390, '"Ver como" fica na faixa');
    assert.ok(z.t >= w.t && z.b <= w.b && z.r <= w.r, 'os botões de tamanho ficam dentro da caixa');
    assert.equal(await p.locator('.ego .vh').isVisible(), true, '"Ver como" está escrito ao lado da lista');
    assert.equal(await p.locator('#mini').isVisible(), false);
    // A contagem de caixas realçadas e a legenda da ajuda de cores: também por baixo, e sem sair do ecrã.
    await p.locator('#stage .p:not(.me)').first().evaluate(b => b.click());
    await p.tap('#verM summary');
    await p.setChecked('#clT', true);
    await p.keyboard.press('Escape');
    for (const id of ['#clg', '#hlN']) {
      const r = await ret(id), w2 = await ret('#wrap');
      assert.equal(await p.locator(id).isVisible(), true, id);
      assert.ok(r.t >= w2.b && r.l >= 0 && r.r <= 390, `${id} por baixo da árvore e dentro do ecrã: ${Math.round(r.l)}–${Math.round(r.r)}`);
    }
    // Coluna das gerações: estreita, com os nomes ao alto e sem passarem uns por cima dos outros.
    assert.ok((await ret('#gens')).w <= 30, 'coluna das gerações estreita');
    const nomes = await p.locator('#gens .rl:visible').evaluateAll(l => l.map(x => { const r = x.getBoundingClientRect(); return { t: r.top, b: r.bottom, w: r.width, h: r.height }; }).sort((a, b) => a.t - b.t));
    assert.ok(nomes.length >= 4 && nomes.every(n => n.h > n.w), 'nomes ao alto');
    nomes.forEach((n, i) => { if (i) assert.ok(n.t >= nomes[i - 1].b - 1, 'os nomes das gerações não se sobrepõem'); });
    // As décadas de cada geração também aparecem ao alto, ao lado do nome, e as duas linhas cabem na largura da coluna.
    const decs = await p.locator('#gens .rl:visible').evaluateAll(l => l.map(x => ({ d: !!x.querySelector('.rd')?.getBoundingClientRect().width, cabe: x.scrollWidth <= x.clientWidth })));
    assert.ok(decs.some(x => x.d), 'há décadas à vista');
    assert.ok(decs.every(x => x.cabe), 'o nome e as décadas cabem na coluna');
    await p.tap('#verM summary');
    await p.setChecked('#clT', false);
    await p.keyboard.press('Escape');
    await p.locator('#stage .p.me').evaluate(b => b.click());
  });

  test('a ficha começa minimizada e fica no fundo do ecrã: controlos, árvore, faixa e ficha cabem num ecrã, e um toque abre a ficha', async () => {
    await p.locator('.tools').evaluate(e => e.scrollIntoView());
    assert.equal(await p.locator('#info').evaluate(i => i.classList.contains('min')), true);
    const t = await ret('.tools'), w = await ret('#wrap'), f = await ret('.tbar'), i = await ret('#info');
    assert.ok(t.t >= -1 && i.b <= 844, `cabe tudo no ecrã: de ${Math.round(t.t)} a ${Math.round(i.b)}`);
    assert.ok(f.b <= i.t, 'a ficha não tapa a faixa nem a árvore');
    assert.ok(w.h >= 480, 'a árvore fica com a maior parte do ecrã: ' + w.h);
    // Tocar numa caixa mostra logo quem é, sem sair da árvore.
    const outro = await p.locator('#stage .p:not(.hid):not(.me)').first().evaluate(b => b.dataset.id);
    await p.locator(`#stage .p[data-id="${outro}"]`).evaluate(b => b.click());
    assert.ok((await p.locator('#info h2').innerText()).length > 2);
    assert.ok((await ret('#info')).b <= 844, 'a ficha continua à vista');
    // Um toque na linha abre a ficha e leva a página até ela; o botão volta a minimizá-la.
    await p.tap('#info h2');
    await p.waitForFunction(() => { const r = document.getElementById('info').getBoundingClientRect(); return !document.getElementById('info').classList.contains('min') && r.top < 200; });
    assert.equal(await p.locator('#info dl').first().isVisible(), true, 'a ficha toda');
    await p.tap('#info [data-win]');
    assert.equal(await p.locator('#info').evaluate(x => x.classList.contains('min')), true);
    await p.locator('#stage .p.me').evaluate(b => b.click());
  });

  test('dois dedos aumentam e diminuem a árvore, com o ponto entre os dedos sempre no mesmo sítio', async () => {
    await p.locator('.tools').evaluate(e => e.scrollIntoView());
    await p.evaluate(() => center(document.querySelector('#stage .p.me').dataset.id, false, true));
    const eu = p.locator('#stage .p.me'), meio = async () => { const b = await eu.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const c0 = await meio(), z0 = await escala(), cdp = await ctx.newCDPSession(p);
    const dedos = d => [{ x: c0.x - d, y: c0.y, id: 0 }, { x: c0.x + d, y: c0.y, id: 1 }];
    const belisca = async ds => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: dedos(ds[0]) });
      for (const d of ds.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: dedos(d) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await belisca([40, 46, 52, 60]);
    const z1 = await escala(), c1 = await meio();
    assert.ok(Math.abs(z1 - z0 * 1.5) < 0.02, `afastar os dedos aumenta: ${z0} → ${z1}`);
    assert.ok(Math.abs(c1.x - c0.x) < 3 && Math.abs(c1.y - c0.y) < 3, `o ponto entre os dedos não foge: ${JSON.stringify(c0)} → ${JSON.stringify(c1)}`);
    await belisca([60, 52, 46, 40]);
    assert.ok(Math.abs((await escala()) - z0) < 0.02, 'juntar os dedos volta ao tamanho de antes');
    assert.equal(await p.evaluate(() => document.documentElement.clientWidth === innerWidth && (window.visualViewport ? visualViewport.scale : 1)), 1, 'a página não é ampliada, só a árvore');
  });
});

describe('rodapé', () => {
  let p;
  before(async () => { p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1200, height: 800 }); });
  after(async () => done(p));

  test('crédito com o link do autor e o de ajudar, no fim da página em cada separador e dentro do ecrã no telemóvel', async () => {
    assert.equal((await p.locator('footer.cred').innerText()).trim(), 'Árvore de Família por Pedro Vicente');
    const links = await p.locator('footer.cred a').evaluateAll(l => l.map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel]));
    assert.deepEqual(links, [['Pedro Vicente', 'https://pedrovicente.pt', '_blank', 'noopener']]);
    const onde = () => p.locator('footer.cred').evaluate(e => { const r = e.getBoundingClientRect(); return { h: r.height, falta: document.documentElement.scrollHeight - (r.bottom + scrollY), l: r.left, r: r.right, w: document.documentElement.clientWidth }; });
    for (const t of ['#t-arvore', '#t-bd', '#t-cont']) {
      await p.click(t);
      const f = await onde();
      assert.ok(f.h > 0 && Math.abs(f.falta) < 2, 'rodapé no fim da página em ' + t + ': ' + JSON.stringify(f));
    }
    await p.setViewportSize({ width: 390, height: 844 });
    const f = await onde();
    assert.ok(f.h > 0 && f.l >= 0 && f.r <= f.w + 1, 'rodapé dentro do ecrã estreito: ' + JSON.stringify(f));
  });
});

describe('estilo clássico', () => {
  const cor = (p, sel, k) => p.locator(sel).first().evaluate((e, k) => getComputedStyle(e)[k], k);
  const cinza = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return r === g && g === b; };
  for (const colorScheme of ['light', 'dark']) test('preto e branco no site todo, guardado neste browser (' + colorScheme + ')', async () => {
    const c = await browser.newContext({ viewport: { width: 1300, height: 950 }, colorScheme }), p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    server.user = ADMIN;
    await p.goto(server.url);
    await p.waitForSelector('#stage .p:not(.hid)');
    const antes = await caixas(p), verde = await cor(p, 'header', 'backgroundColor');
    assert.equal(await p.inputValue('#estilo'), '');
    assert.ok(!cinza(verde));
    await p.selectOption('#estilo', 'classico');
    assert.deepEqual(await caixas(p), antes, 'as caixas não mudam de sítio nem de tamanho');
    for (const [s, k] of [['body', 'backgroundColor'], ['body', 'color'], ['header', 'backgroundColor'], ['header h1', 'color'], ['#stage .p:not(.hid)', 'borderTopColor'], ['#stage .p:not(.hid)', 'backgroundColor'], ['.tabs [aria-selected=true]', 'color']])
      assert.ok(cinza(await cor(p, s, k)), s + ' ' + k);
    // Sem cor, os dois lados distinguem-se pela moldura.
    const mold = s => cor(p, `#stage .p[data-s=${s}]:not(.hid):not(.empty):not(.me)`, 'borderLeftStyle');
    assert.notEqual(await mold('p'), await mold('m'));
    // O nome, as datas e o lugar cabem no cartão.
    const fora = await p.locator('#stage .p:not(.hid):not(.col) small span:first-child').evaluateAll(l => l.filter(x => { const a = x.getBoundingClientRect(), b = x.closest('.p').getBoundingClientRect(); return a.width && (a.left < b.left - 1 || a.right > b.right + 1); }).length);
    assert.equal(fora, 0);

    await p.reload();
    assert.equal(await p.inputValue('#estilo'), 'classico');
    for (const v of ['foco', 'leque', 'corredores', 'ramo', '']) await p.selectOption('#esq', v);
    await p.selectOption('#estilo', '');
    assert.equal(await cor(p, 'header', 'backgroundColor'), verde);
    await p.reload();
    assert.equal(await p.inputValue('#estilo'), '');
    await c.close();
    assert.deepEqual(p.errs, []);
  });
});

test('curiosidades: os filhos escritos em texto contam para a idade dos pais, sem netos, casamentos nem dúvidas', async () => {
  const fs = await import('node:fs');
  const js = fs.readFileSync(path.join(ROOT, 'src/page/app.js'), 'utf8');
  const fn = js.match(/function nascEm\(t\)\{[\s\S]*?\n return out\}/)[0];
  const nascEm = new Function('plainT', fn + ';return nascEm')(t => String(t).replace(/\[\[([\w-]+)\|([^\]]+)\]\]/g, '$2'));
  const anos = t => nascEm(t).map(x => x.y);
  assert.deepEqual(nascEm('Rui (n. 1/02/1870; casou em 1895; m. 1940)'), [{ y: 1870, m: 2, d: 1, ap: false }]);
  assert.deepEqual(anos('Rui (1751), Ana (1753–1820) e Zé (c. 1755)'), [1751, 1753]);
  assert.deepEqual(anos('Rita, nascida a 30/12/1740 e batizada a 9/01/1741; Rui (bat. 1744)'), [1740, 1744], 'o batizado não conta duas vezes');
  assert.deepEqual(anos('Clara (casou com Rui; mãe de Zé, n. c. 1771, e de Ana, n. 7/08/1772)'), [], 'netos');
  assert.deepEqual(anos('Rui, casado com Ana (1777)'), [], 'ano do casamento');
  assert.deepEqual(anos('Rui (n. 1870, por confirmar); provavelmente Zé (1872); meia-irmã Ana (1860)'), []);
  assert.deepEqual(anos(null), []);
});

test('curiosidades: os pais e as mães mais velhos, em separado', async () => {
  const p = await open(ADMIN);
  await p.click('#t-tr');
  const cartao = t => p.locator('#tr > div', { has: p.locator('h3', { hasText: t }) }).innerText();
  const pais = await cartao('Os pais mais velhos'), maes = await cartao('As mães mais velhas');
  assert.match(pais, /No último filho.*\n+Joaquim Duarte Magalhães aos 51 anos \(Manuel Tavares Magalhães, 1928; pelo menos 6 filhos\)/);
  assert.match(pais, /No primeiro filho.*\n+José Tavares Carvalho aos 39 anos \(1909\)/);
  assert.match(maes, /No último filho.*\n+Rosa Tavares Carvalha aos 44 anos/);
  assert.match(maes, /No primeiro filho.*\n+Emília Duarte Magalhães aos 36 anos/);
  await done(p);
});

test('curiosidades: a árvore de exemplo tem um caso de cada uma', async () => {
  const p = await open(ADMIN);
  await p.click('#t-tr');
  const h = await p.locator('#tr h3').allInnerTexts();
  // "Bodas à vista" depende do dia de hoje: não se testa aqui.
  for (const t of ['O nome mais repetido', 'Tantas Marias', 'O apelido mais comum', 'Nome próprio e apelido', 'A maior ninhada', 'Os pais mais velhos',
    'As mães mais velhas', 'Aniversários partilhados', 'Colheitas (nascidos no mesmo ano)', 'Terra natal', 'A década mais fértil', 'Decano da família',
    'O casal mais "sincronizado"', 'O casamento mais antigo', 'O casamento mais longo', 'O casamento mais recente', 'Anos de casamentos', 'O mês dos casamentos',
    'Relevância histórica', 'Emigração', 'Serviço militar', 'Alcunhas', 'A freguesia da família', 'O lugar com mais gente', 'Gerações na mesma terra', 'Irmãos casados com irmãos',
    'Casamentos com dispensa', 'Casamento em família', 'As profissões mais frequentes', 'De pais para filhos', 'Irmãos com a mesma profissão',
    'Casais com a mesma profissão', 'Nome herdado dos avós', 'Ofícios de antigamente', 'As vidas mais longas conhecidas', 'Quem casou mais novo', 'Apelidos no feminino']) assert.ok(h.includes(t), 'falta: ' + t);
  assert.doesNotMatch(await p.locator('#tr').innerText(), /é [oa] [oa] /, 'alcunha com o artigo repetido');
  await done(p);
});

test('curiosidades: um tema, uma caixa; quem lista muita gente usa uma linha por pessoa', async () => {
  const p = await open(ADMIN);
  await p.click('#t-tr');
  const t = await p.locator('#tr > div > h3').allTextContents();
  assert.deepEqual(t.filter((x, i) => t.indexOf(x) !== i), [], 'títulos repetidos');
  const caixa = h => p.locator('#tr > div', { has: p.locator('h3', { hasText: h }) });
  for (const h of ['Alcunhas', 'Casamento em família', 'O mês dos casamentos']) {
    if (await caixa(h).count()) assert.ok(await caixa(h).locator('ul.trl > li').count() > 0, h + ': lista com uma linha por pessoa');
  }
  // As listas grandes mostram só as 8 primeiras linhas e escondem o resto em "Mais N".
  for (const ul of await p.locator('#tr > div > .trx > ul.trl').all()) {
    const n = await ul.locator(':scope > li').count();
    assert.ok(n <= 12, 'lista com ' + n + ' linhas à vista');
  }
  await done(p);
});

test('a árvore como prenda: escolhe-se quem nasceu até 1910 e o ficheiro abre sozinho', async () => {
  const p = await open(ADMIN);
  await p.click('#t-ex');
  assert.equal(await p.locator('#prdP option[value=man]').count(), 0, 'nasceu depois de 1910');
  await p.selectOption('#prdP', 'gui');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#prdG')]);
  await p.waitForFunction(() => /guardado/.test(document.getElementById('prdS').textContent));
  assert.match(d.suggestedFilename(), /^arvore-[a-z0-9-]+\.html$/);
  const f = path.join(ROOT, 'tests/.tmp', d.suggestedFilename());
  await d.saveAs(f);
  await done(p);
  const q = await open(ADMIN, pathToFileURL(f).href);
  const nome = TREE.people.find(x => x.id === 'gui').sh;
  assert.equal(await q.locator('header h1').innerText(), 'Árvore de ' + nome);
  assert.equal(await q.locator('#t-ex, #p-ex').count(), 0, 'a prenda não tem Configurações');
  assert.equal((await q.locator('footer.cred').innerText()).trim(), 'Árvore de Família por Pedro Vicente');
  assert.ok(await q.evaluate(() => { const a = document.querySelector('header .in>p').getBoundingClientRect(), b = document.getElementById('esq').getBoundingClientRect(); return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right; }), 'o texto do topo não tapa os menus');
  assert.ok(await q.locator('#stage .p').count() > 2);
  for (const e of ['foco', 'leque', 'corredores', 'ramo', '']) await q.selectOption('#esq', e);
  for (const t of await q.locator('[role=tab]').all()) await t.click();
  await done(q);
});

test('curiosidades divididas pelos dois lados, sempre pela mesma ordem', async () => {
  const p = await open(ADMIN);
  await p.click('#t-tr');
  const L = await p.evaluate(() => [...document.querySelectorAll('#tr > div')].map(d => ({ t: d.querySelector('h3').textContent, l: [...d.querySelectorAll('h4.trs')].map(h => h.classList[1].slice(3)), ids: [...d.querySelectorAll('h4.trs')].map(h => [h.classList[1].slice(3), [...h.nextElementSibling.querySelectorAll('[data-go]')].map(b => b.dataset.go)]) })));
  assert.deepEqual(L[0].l, [], 'a primeira é sobre a pessoa central');
  assert.ok(L.filter(x => x.l.join() === 'p,m').length > 15);
  assert.ok(L.every(x => ['', 'p', 'm', 'p,m'].includes(x.l.join())));
  const lado = new Map(TREE.people.map(x => [x.id, x.s]));
  for (const h of ['Alcunhas', 'As vidas mais longas conhecidas', 'Relevância histórica']) for (const [l, ids] of L.find(x => x.t === h).ids) {
    assert.ok(ids.length && ids.every(i => [l, 'k'].includes(lado.get(i))), h + ', ' + l);
  }
  // Quem descende dos dois lados vê tudo junto.
  await p.locator('[role=tab]').first().click();
  await p.selectOption('#egoSel', 'tom');
  assert.equal(await p.locator('#tr h4.trs').count(), 0);
  await done(p);
});

test('no telemóvel nenhuma tab passa a largura do ecrã', async () => {
  const p = await open(ADMIN, '/', { width: 360, height: 800 });
  for (const t of await p.locator('[role=tab]').all()) {
    await t.click();
    await p.evaluate(() => document.querySelectorAll('[role=tabpanel]:not([hidden]) details').forEach(d => { d.open = true; }));
    // A página pode cortar o que sobra (overflow-x: clip): mede-se o conteúdo, não a barra de deslocamento.
    const mal = await p.evaluate(() => [...document.querySelectorAll(':is(.trivia, .gaps) > div')].filter(c => c.offsetWidth && (c.scrollWidth > c.clientWidth + 1 || c.getBoundingClientRect().right > innerWidth + 1)).map(c => c.innerText.slice(0, 40)));
    assert.deepEqual(mal, [], await t.innerText());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 361, 'página mais larga do que o ecrã: ' + await t.innerText());
  }
  await done(p);
});

test('quem foi abandonado em bebé tem uma marca no lugar da linha dos pais', async () => {
  const p = await open(ADMIN);
  const rod = TREE.people.filter(x => x.rod).map(x => x.id).sort(), id = rod[0];
  assert.ok(rod.length, 'há pelo menos um caso');
  assert.deepEqual((await p.locator('#stage .p .rod').evaluateAll(l => l.map(e => e.closest('.p').dataset.id))).sort(), rod);
  const txt = await card(p, id);
  assert.match(field(txt, 'PAIS|Pais'), /^Desconhecidos: foi abandonad[oa] em bebé/);
  // A marca fica por cima da caixa, no espaço entre as gerações.
  await p.evaluate(i => center(i), id); // abre o ramo, se estiver recolhido
  await p.waitForSelector(`#stage .p[data-id=${id}]:not(.hid) .rod`);
  const [m, c] = await p.locator(`#stage .p[data-id=${id}]`).evaluate(b => [b.querySelector('.rod').getBoundingClientRect(), b.getBoundingClientRect()].map(r => ({ t: r.top, b: r.bottom, l: r.left, r: r.right })));
  assert.ok(m.b < c.t, 'por cima da caixa');
  assert.ok(m.l >= c.l - 2 && m.r <= c.r + 2, 'não passa a largura da caixa');
  // No Leque, a mesma marca: só em quem a tem, inteira dentro do desenho, e também em quem está ao centro.
  await p.selectOption('#esq', 'leque');
  const marcas = () => p.locator('#esqC .rodq').evaluateAll(l => l.map(e => {
    const m = e.getBoundingClientRect(), s = e.ownerSVGElement.getBoundingClientRect();
    // Ângulo dos braços do ✕ no ecrã: 45° em qualquer fatia (a 0° ou 90° seria um +).
    const g = l => { const m = l.getScreenCTM(), v = n => l[n].baseVal.value, dx = v('x2') - v('x1'), dy = v('y2') - v('y1'); return Math.atan2(m.b * dx + m.d * dy, m.a * dx + m.c * dy) * 180 / Math.PI; };
    const x = [...e.querySelectorAll('line.x')].map(g);
    return { id: e.closest('.eq').dataset.id, xis: x.length === 2 && x.every(a => Math.abs(((a % 90) + 90) % 90 - 45) < 5), dentro: m.left >= s.left - 1 && m.right <= s.right + 1 && m.top >= s.top - 1 && m.bottom <= s.bottom + 1 };
  }));
  for (const c of new Set(['', ...rod, ...TREE.couples.filter(c => rod.includes(c[0]) || rod.includes(c[1])).map(c => c[2][0]).filter(Boolean)])) {
    if (c) await p.evaluate(i => setEgo(i), c); // '' é quem está ao centro ao abrir
    const vis = await p.locator('#esqC .eq').evaluateAll(l => l.map(e => e.dataset.id));
    const ms = await marcas();
    assert.deepEqual(ms.map(m => m.id).sort(), vis.filter(i => rod.includes(i)).sort(), 'marcas no Leque de ' + (c || 'quem entrou'));
    assert.ok(ms.every(m => m.xis), 'é um ✕ e não um +, no Leque de ' + (c || 'quem entrou'));
    assert.ok(ms.every(m => m.dentro), 'marca dentro do desenho no Leque de ' + (c || 'quem entrou'));
  }
  await done(p);
});

test('quem não tem registos mais antigos tem uma caixa a desfazer-se no lugar dos pais', async () => {
  const p = await open(ADMIN);
  const fim = TREE.people.filter(x => x.fim).map(x => x.id).sort(), id = fim[0];
  assert.ok(fim.length, 'há pelo menos um caso');
  assert.deepEqual((await p.locator('#stage .p .fim').evaluateAll(l => l.map(e => e.closest('.p').dataset.id))).sort(), fim);
  assert.ok(field(await card(p, id), 'PAIS|Pais').startsWith('A memória perdeu-se aqui: '));
  await p.evaluate(i => center(i), id);
  await p.waitForSelector(`#stage .p[data-id=${id}]:not(.hid) .fim`);
  assert.ok(await p.locator('#fimLg').isVisible(), 'legenda da árvore');
  // Fica por cima da caixa da pessoa, sem tocar nas outras caixas à vista (depois de as caixas deixarem de deslizar).
  await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => {}))));
  const mal = await p.evaluate(() => {
    const vis = [...document.querySelectorAll('#stage .p:not(.hid)')], R = vis.map(b => b.getBoundingClientRect());
    return vis.flatMap((b, i) => {
      const m = b.querySelector('.fim')?.getBoundingClientRect();
      if (!m) return [];
      const toca = R.some((r, j) => j !== i && m.left < r.right - 1 && m.right > r.left + 1 && m.top < r.bottom - 1 && m.bottom > r.top + 1);
      return m.bottom > R[i].top + 1 || toca ? [b.dataset.id] : [];
    });
  });
  assert.deepEqual(mal, [], 'caixas a desfazer-se fora do sítio');
  // Nos esquemas de um filho dessa pessoa, com a legenda.
  const filho = TREE.couples.find(c => c.slice(0, 2).includes(id) && c[2].length)[2][0];
  for (const e of ['leque', 'foco', 'corredores', 'ramo']) {
    await p.selectOption('#esq', e);
    await p.evaluate(i => setEgo(i), filho);
    assert.ok(await p.locator('#esqC :is(.fimE, .fimq)').count() > 0, e + ': caixa a desfazer-se');
    assert.ok(await p.locator('#esqLg .fimLg').isVisible(), e + ': legenda');
  }
  const fora = await p.evaluate(() => { document.querySelector('#esq').value = 'leque'; document.querySelector('#esq').dispatchEvent(new Event('change', { bubbles: true })); const s = document.querySelector('#esqC svg').getBoundingClientRect(); return [...document.querySelectorAll('#esqC .fimq')].filter(e => { const r = e.getBoundingClientRect(); return r.left < s.left - 1 || r.right > s.right + 1 || r.top < s.top - 1; }).length; });
  assert.equal(fora, 0, 'inteiras dentro do Leque');
  await done(p);
});

test('relevância histórica: cargos e títulos na ficha e nas Curiosidades', async () => {
  const p = await open(ADMIN);
  const hs = TREE.people.filter(x => x.hist);
  assert.ok(hs.length, 'há pelo menos um caso');
  assert.match(await card(p, hs[0].id), /relevância histórica/i);
  await p.locator('[role=tab]', { hasText: 'Curiosidades' }).click();
  const txt = await p.locator('#p-tr').innerText();
  assert.match(txt, /relevância histórica/i);
  for (const x of hs) assert.ok(txt.includes(x.hist.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1')), x.id);
  await done(p);
});

test('antepassados comuns: cada ramo tem a sua cor até ao cimo, igual em todos os esquemas', async () => {
  const p = await open(ADMIN);
  const ego = await p.locator('#egoSel').evaluate(s => s.value);
  let algum = false;
  for (const e of await p.locator('#egoSel option').evaluateAll(l => l.map(o => o.value))) {
    await p.selectOption('#egoSel', e);
    const L = await p.locator('#stage .p:is(.meet,.both)').evaluateAll(l => l.map(b => [b.dataset.id, b.dataset.m, b.classList.contains('meet')]));
    const tom = new Map(L.map(([id, m]) => [id, m])), une = new Set(L.filter(x => x[2]).map(x => x[0]));
    assert.equal(await p.locator('#stage .p[data-m]:not(.meet,.both)').count(), 0);
    const casais = TREE.couples.filter(([a, b]) => tom.has(a) && tom.has(b));
    for (const [a, b] of casais) assert.equal(tom.get(a), tom.get(b), `${a} e ${b}: o mesmo tom`);
    // Do casal em que os ramos se unem para cima é tudo da mesma cor, ou da de um ramo comum mais próximo de hoje (tom mais baixo).
    const r = new Map(TREE.people.map(x => [x.id, x.r]));
    for (const [a, b, fs] of TREE.couples) for (const f of fs) if (tom.has(f)) for (const x of [a, b]) if (tom.has(x)) assert.ok(+tom.get(x) <= +tom.get(f), `${x}: a cor do ramo de ${f}`);
    const pais = id => TREE.couples.filter(c => c[2].includes(id)).flatMap(c => [c[0], c[1]]).filter(x => tom.has(x));
    const acima = new Set(), q = [...une]; while (q.length) for (const x of pais(q.pop())) if (!acima.has(x)) { acima.add(x); q.push(x); }
    const raiz = casais.filter(([a, b]) => une.has(a) && une.has(b) && !acima.has(a) && !acima.has(b)).map(([a]) => a).sort((a, b) => r.get(b) - r.get(a)), t = raiz.map(a => +tom.get(a));
    if (raiz.length && raiz.length <= 8) assert.equal(new Set(t).size, t.length, 'ramos diferentes, cores diferentes');
    raiz.forEach((a, i) => { if (i && r.get(a) < r.get(raiz[i - 1])) assert.ok(t[i] >= t[i - 1], a + ': mais longe de hoje, menos vermelho'); });
    if (L.length) assert.ok(L.some(([, m]) => m === '0'), 'há sempre o mais vermelho');
    if (!L.length) continue;
    algum = true;
    await p.selectOption('#esq', 'leque');
    for (const [id, m] of await p.locator('#esqC .eq:is(.meet,.both)').evaluateAll(l => l.map(b => [b.dataset.id, b.dataset.m]))) assert.equal(m, tom.get(id), id + ' no Leque');
    await p.selectOption('#esq', '');
  }
  assert.ok(algum, 'há pelo menos uma pessoa com antepassados comuns');
  await p.selectOption('#egoSel', ego);
  await done(p);
});
test('quem entrou é a pessoa central nos esquemas, mesmo com um endereço centrado em quem não tem família à vista, e pode sempre voltar a si', async () => {
  const p = await open('marta@example.test', '/#ana');
  const centro = () => p.locator('#esqC .eq.me').first().getAttribute('data-id');
  assert.equal(await p.locator('#egoSel').inputValue(), 'marta');
  for (const k of ['foco', 'leque', 'corredores']) {
    await p.selectOption('#esq', k);
    assert.equal(await centro(), 'marta', k);
    await p.selectOption('#egoSel', 'rui');
    assert.equal(await centro(), 'rui', k + ': outra pessoa central');
    assert.equal(await p.locator('#esqMsg').isVisible(), false, k + ': a ficha acompanha a pessoa central');
    await p.selectOption('#egoSel', 'marta');
    assert.equal(await centro(), 'marta', k + ': de volta a quem entrou');
  }
  await p.selectOption('#esq', '');
  await done(p);
});
test('ao entrar, todas as tabs ficam centradas em quem entrou, seja qual for o endereço', async () => {
  const p = await open('marta@example.test', '/#rui');
  const nome = TREE.people.find(x => x.id === 'marta').n, um = nome.split(' ')[0];
  assert.equal(await p.locator('#egoSel').inputValue(), 'marta');
  assert.equal(await p.locator('#stage .p.me').getAttribute('data-id'), 'marta', 'árvore');
  assert.match(await p.locator('#sn h3').first().textContent(), new RegExp('^Família d[oa] ' + um), 'apelidos');
  assert.match(await p.locator('#tr > div').first().textContent(), new RegExp('^À volta d[oa] ' + um), 'curiosidades');
  // O parentesco escrito em cada tab é com quem entrou, não com o casal central.
  const mae = TREE.couples.find(c => c[2].includes('marta'))[1];
  assert.match(await p.locator(`#tl li.b:has([data-go=${mae}])`).first().textContent(), /Mãe/, 'linha do tempo');
  await p.click('#t-map');
  assert.equal(await p.locator('#mapp').inputValue(), 'marta', 'mapas');
  await p.click('#t-ex');
  assert.match(await p.locator('#exroot').textContent(), new RegExp(um), 'exportar');
  // Quem escolhe outra pessoa muda também as tabs, e ao recarregar a escolha mantém-se.
  await p.click('#t-arvore');
  await p.selectOption('#egoSel', 'rui');
  assert.doesNotMatch(await p.locator('#tr > div').first().textContent(), new RegExp('^À volta d[oa] ' + um));
  await p.reload();
  await p.waitForSelector('#stage .p:not(.hid)');
  assert.equal(await p.locator('#egoSel').inputValue(), 'rui', 'ao recarregar');
  await done(p);
});
