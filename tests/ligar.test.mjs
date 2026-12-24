// Ligar árvores: duas instalações simuladas (a nossa, A, e outra, B), que falam uma com a outra por fetch.
import { describe, test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { chromium } from 'playwright';
import { ADMIN, FIXTURE, HOST, OUTRA, ROOT, TREE, USER, injected, rede, serve, setup } from './helpers.mjs';

const out = path.join(ROOT, 'tests/.tmp/comuns.mjs');
await esbuild.build({ entryPoints: [path.join(ROOT, 'src/worker/comuns.ts')], bundle: true, format: 'esm', outfile: out, logLevel: 'warning' });
const { comuns, palavras } = await import(pathToFileURL(out).href);

let A, B;
const novo = async () => { rede.clear(); A = await setup(); B = await setup({ outra: true }); };
const adm = (x, p, o) => x.fetchAs(ADMIN, p, o);
const post = (x, p, json) => adm(x, p, { method: 'POST', json });
const apaga = (x, p) => adm(x, p, { method: 'DELETE' });
const convite = async (o = {}) => (await post(A, '/api/convites', { prazo: 24, ...o })).json();
/** B liga-se à árvore de A. */
const liga = async (o = {}, c) => { const k = c || await convite(o); const r = await post(B, '/api/ligacoes', { url: k.url, password: k.password }); assert.equal(r.status, 200, await r.clone().text()); return { ...k, idB: (await r.json()).id, idA: lista(A)[0] }; };
const lista = x => [...x.DATA.store.keys()].filter(k => k.startsWith('liga:')).map(k => k.slice(5));
const estado = async x => (await adm(x, '/api/ligacoes')).json();
const ver = (x, id, email = ADMIN) => x.fetchAs(email, '/ligada/' + id);
const VIVO = TREE.people.find(p => p.n && p.id === FIXTURE.pessoas[ADMIN]);

describe('convites', () => {
  beforeEach(novo);

  test('só o administrador cria convites, vê ligações ou se liga', async () => {
    for (const [p, m] of [['/api/convites', 'POST'], ['/api/ligacoes', 'GET'], ['/api/ligacoes', 'POST'], ['/api/ligacoes/previa', 'GET'], ['/api/convites/' + 'a'.repeat(32), 'DELETE']])
      assert.equal((await A.fetchAs(USER, p, { method: m, json: m === 'POST' ? { prazo: 24 } : undefined })).status, 403, m + ' ' + p);
    assert.ok([401, 403].includes((await A.fetchAs(null, '/api/ligacoes')).status));
  });

  test('o convite tem URL e password; a password não fica guardada nem volta a aparecer', async () => {
    const c = await convite();
    assert.match(c.url, /^https:\/\/[^/]+\/p\/ligar\/[0-9a-f]{32}$/);
    assert.match(c.password, /^([a-z2-9]{4}-){3}[a-z2-9]{4}$/);
    const tudo = JSON.stringify([...A.DATA.store]) + JSON.stringify(await estado(A));
    assert.ok(!tudo.includes(c.password) && !tudo.includes(c.password.replace(/-/g, '')));
    const g = await A.fetchAs(null, new URL(c.url).pathname);
    assert.equal(g.status, 200);
    assert.ok(!(await g.text()).includes('const TREE'));
  });

  test('temporário ou permanente; outros prazos são recusados', async () => {
    assert.ok((await convite({ prazo: 1 })).exp);
    assert.equal((await convite({ prazo: 0 })).exp, null);
    assert.equal((await post(A, '/api/convites', { prazo: 5 })).status, 400);
  });

  test('password errada, URL inventado e convite expirado dão a mesma resposta', async () => {
    const c = await convite(), p = new URL(c.url).pathname;
    const tenta = (u, password) => A.fetchAs(null, u, { method: 'POST', json: { password } });
    const r = [await tenta(p, 'errada'), await tenta('/p/ligar/' + '0'.repeat(32), c.password)];
    const k = 'convite:' + c.t;
    A.DATA.setJson(k, { ...A.DATA.json(k), exp: new Date(Date.now() - 1000).toISOString() });
    r.push(await tenta(p, c.password));
    assert.deepEqual(r.map(x => x.status), [403, 403, 403]);
    assert.equal(new Set(await Promise.all(r.map(x => x.text()))).size, 1);
    assert.equal((await post(B, '/api/ligacoes', { url: c.url, password: 'errada' })).status, 400);
    assert.deepEqual([lista(A), lista(B)], [[], []]);
  });

  test('ao fim de dez falhas o convite fica bloqueado, mesmo com a password certa', async () => {
    const c = await convite(), p = new URL(c.url).pathname;
    for (let i = 0; i < 10; i++) await A.fetchAs(null, p, { method: 'POST', json: { password: 'x' + i } });
    assert.equal((await post(B, '/api/ligacoes', { url: c.url, password: c.password })).status, 400);
    const k = 'convite:' + c.t;
    A.DATA.setJson(k, { ...A.DATA.json(k), ate: Date.now() - 1 });
    await liga({}, c);
  });

  test('a password aceita-se sem hífenes e em maiúsculas', async () => {
    const c = await convite();
    await liga({}, { ...c, password: ' ' + c.password.replace(/-/g, '').toUpperCase() });
  });

  test('só se fazem pedidos a endereços https públicos', async () => {
    const t = '/p/ligar/' + 'a'.repeat(32);
    for (const u of ['http://outra.example.org' + t, 'https://127.0.0.1' + t, 'https://[::1]' + t, 'https://2130706433' + t, 'https://localhost' + t, 'https://x.internal' + t, 'https://a:b@outra.example.org' + t, 'https://outra.example.org:8443' + t, HOST + t, OUTRA, 'lixo'])
      assert.equal((await post(A, '/api/ligacoes', { url: u, password: 'x' })).status, 400, u);
    assert.equal(rede.pedidos.length, 0);
  });
});

describe('ligação dos dois lados', () => {
  beforeEach(novo);

  test('ao ligar, cada lado vê a árvore do outro, com as pessoas em comum', async () => {
    const { idA, idB } = await liga();
    for (const [x, id] of [[A, idA], [B, idB]]) {
      const r = await ver(x, id), h = await r.text();
      assert.equal(r.status, 200);
      const t = injected(h, 'TREE'), s = injected(h, 'SHARE');
      assert.ok(t.people.length > 5);
      assert.ok(t.people.every(p => p.id.startsWith('z_')));
      assert.ok(s.liga.comuns.some(c => c.certeza === 'provavel'));
      assert.equal(injected(h, 'EDITS'), null);
    }
    const [g] = await (await adm(A, '/api/ligadas')).json();
    assert.ok(g.comuns.length > 0);
    for (const c of g.comuns.filter(c => c.certeza === 'provavel')) assert.deepEqual(palavras(TREE.people.find(p => p.id === c.l).n), palavras(c.nome));
  });

  test('por omissão só saem falecidos: nem nomes de vivos, nem dados privados, nem ids', async () => {
    await liga();
    const sai = JSON.stringify(rede.pedidos.map(p => p.corpo)) + JSON.stringify(rede.pedidos.map(p => p.resposta));
    for (const v of [...Object.keys(FIXTURE.pessoas), ...Object.values(FIXTURE.moradas), ...Object.values(FIXTURE.profissoes), VIVO.n, VIVO.sh]) assert.ok(!sai.includes(v), 'saiu: ' + v);
    const t = rede.pedidos[0].corpo.arvore, ids = new Set(TREE.people.map(p => p.id));
    assert.ok(t.people.every(p => !ids.has(p.id)));
    const campos = new Set(t.people.flatMap(p => Object.keys(p)));
    for (const k of campos) assert.ok(['id', 'r', 'x', 's', 'g', 'n', 'sh', 'ph', 'alc', 'ofi', 'res', 'bap', 'bapl', 'b', 'pl', 'cy', 'ca', 'd', 'dl'].includes(k), 'campo a mais: ' + k);
    // Quem não tem óbito nem idade para ter morrido vai sem nome.
    const ano = new Date().getFullYear(), dados = TREE.config?.falecidos || fs.readFileSync(path.join(ROOT, 'src/worker/config.ts'), 'utf8').match(/FALECIDOS[^\n]*\[(.+)\]/)[1].match(/\w+/g);
    for (const p of TREE.people) if (p.n && Number((p.b || '').slice(0, 4)) > ano - 110 && !p.d && !p.dl && !dados.includes(p.id) && !TREE.people.some(q => q !== p && q.n === p.n)) assert.ok(!t.people.some(q => q.n === p.n), 'viva: ' + p.id);
    for (const p of t.people.filter(p => !p.n)) assert.ok(!p.b && !p.cy && !p.pl);
  });

  test('com a opção, vão o nome e o ano dos adultos vivos, nunca os menores nem a data', async () => {
    const y = new Date().getFullYear();
    const menor = TREE.people.find(p => p.n && Number((p.b || '').slice(0, 4)) > y - 17) || TREE.people.find(p => p.n && !TREE.couples.some(c => c[2].length && c.slice(0, 2).includes(p.id)) && !p.d && !p.dl && p.r >= VIVO.r);
    await post(A, '/api/edit', { id: menor.id, f: { b: y - 9 + '-02-03' } });
    await post(A, '/api/edit', { id: VIVO.id, f: { b: '1984-05-06' } });
    await liga({ vivos: 'nomes' });
    const t = rede.pedidos[0].resposta.arvore, v = t.people.find(p => p.vivo && p.n === VIVO.n.replace(/\s*\([^)]*\)/g, '').trim());
    assert.equal(v.cy, '1984');
    assert.ok(!v.b && !v.pl && !v.res);
    assert.ok(!t.people.some(p => p.n === menor.n));
  });

  test('partilhar só um lado', async () => {
    const c = await convite({ parte: 'p' });
    await liga({}, c);
    assert.ok(rede.pedidos[0].resposta.arvore.people.every(p => p.s === 'p'));
  });

  test('por omissão só o administrador vê a árvore ligada; pode mostrá-la à família', async () => {
    const { idA } = await liga();
    assert.equal((await ver(A, idA, USER)).status, 404);
    assert.deepEqual(await (await A.fetchAs(USER, '/api/ligadas')).json(), []);
    await post(A, '/api/ligacoes/' + idA, { familia: true });
    assert.equal((await ver(A, idA, USER)).status, 200);
    assert.equal((await A.fetchAs(USER, '/api/ligadas').then(r => r.json())).length, 1);
    assert.equal((await A.fetchAs(null, '/ligada/' + idA)).status, 403);
  });

  test('confirmar, recusar e desfazer uma pessoa em comum', async () => {
    const { idA } = await liga(), le = async () => (await (await adm(A, '/api/ligadas')).json())[0].comuns, c = (await le())[0];
    const poe = ok => post(A, `/api/ligacoes/${idA}/comum`, { l: c.l, r: c.r, ok });
    await poe(true);
    assert.equal((await le()).find(x => x.l === c.l).certeza, 'confirmada');
    await poe(false);
    assert.ok(!(await le()).some(x => x.l === c.l && x.r === c.r));
    await poe(null);
    assert.ok((await le()).some(x => x.l === c.l && x.r === c.r));
    assert.equal((await post(A, `/api/ligacoes/${idA}/comum`, { l: 'naoexiste', r: c.r, ok: true })).status, 400);
  });

  test('uma pessoa oculta para quem entrou também não aparece pela árvore ligada', async () => {
    // Esconde a USER o primeiro ramo que se possa esconder, com alguém falecido nas duas árvores.
    let oc = null;
    for (const p of TREE.people) if (!oc && p.n?.split(' ').length > 1 && (await post(A, '/api/admin', { email: USER, perm: 'ocultar', ids: [p.id] })).status === 200) oc = p.id;
    for (const x of [A, B]) assert.equal((await post(x, '/api/edit', { id: oc, f: { b: '1901-02-03', d: '1970-04-05' } })).status, 200);
    const { idA } = await liga();
    await post(A, '/api/ligacoes/' + idA, { familia: true });
    const todos = (await (await adm(A, '/api/ligadas')).json())[0].comuns;
    const vis = new Set(injected(await (await A.fetchAs(USER, '/')).text(), 'TREE').people.map(p => p.id));
    const fora = todos.filter(c => !vis.has(c.l));
    assert.ok(fora.length > 0, 'a fixture tem de ter alguém oculto em comum');
    const h = await (await ver(A, idA, USER)).text(), ids = new Set(injected(h, 'TREE').people.map(p => p.id));
    for (const c of fora) assert.ok(!ids.has(c.r), c.l);
    assert.ok(injected(h, 'SHARE').liga.comuns.every(c => vis.has(c.l)));
    assert.ok((await (await A.fetchAs(USER, '/api/ligadas')).json())[0].comuns.every(c => vis.has(c.l)));
  });
});

describe('cortar', () => {
  beforeEach(novo);

  test('de qualquer dos lados, acaba para os dois', async () => {
    for (const quem of ['A', 'B']) {
      await novo();
      const { idA, idB } = await liga(), [x, id, y, idy] = quem === 'A' ? [A, idA, B, idB] : [B, idB, A, idA];
      assert.deepEqual(await (await apaga(x, '/api/ligacoes/' + id)).json(), { ok: true, avisados: true });
      assert.equal((await ver(x, id)).status, 404);
      assert.equal((await ver(y, idy)).status, 404);
      for (const z of [A, B]) assert.ok(![...z.DATA.store.keys()].some(k => k.startsWith('retrato:')), 'ficou uma cópia');
      assert.ok((await estado(y)).ligacoes[0].cortada);
      assert.deepEqual(await (await adm(y, '/api/ligadas')).json(), []);
    }
  });

  test('com o outro lado em baixo, este corta logo e o outro descobre ao voltar a ler', async () => {
    const { idA, idB } = await liga();
    rede.baixo.add(new URL(OUTRA).host);
    assert.equal((await (await apaga(A, '/api/ligacoes/' + idA)).json()).avisados, false);
    assert.equal((await ver(A, idA)).status, 404);
    rede.baixo.clear();
    const k = 'liga:' + idB;
    B.DATA.setJson(k, { ...B.DATA.json(k), at: new Date(Date.now() - 3600e3).toISOString() });
    assert.equal((await ver(B, idB)).status, 410);
    assert.equal(B.DATA.json('retrato:' + idB), null);
    assert.equal((await ver(B, idB)).status, 404);
  });

  test('se o outro lado não responde, mostra-se a última cópia', async () => {
    const { idA } = await liga();
    rede.baixo.add(new URL(OUTRA).host);
    const r = await ver(A, idA);
    assert.equal(r.status, 200);
    assert.equal(injected(await r.text(), 'SHARE').liga.velha, true);
  });

  test('revogar o convite corta as ligações feitas com ele; o fim do prazo não', async () => {
    const c = await liga(), k = 'convite:' + c.t;
    A.DATA.setJson(k, { ...A.DATA.json(k), exp: new Date(Date.now() - 1000).toISOString() });
    assert.equal((await ver(B, c.idB)).status, 200);
    assert.equal((await ver(A, c.idA)).status, 200);
    assert.equal((await apaga(A, '/api/convites/' + c.t)).status, 200);
    assert.equal((await ver(B, c.idB)).status, 404);
    assert.deepEqual((await estado(A)).ligacoes, []);
  });

  test('sem o segredo da ligação não se lê nem se corta', async () => {
    const { idA } = await liga();
    for (const op of ['ler', 'cortar']) for (const h of [{}, { authorization: 'Bearer ' + 'a'.repeat(64) }])
      assert.equal((await A.fetchAs(null, '/p/ligar/l/' + idA, { method: 'POST', json: { op }, headers: h })).status, 410);
    assert.equal((await ver(A, idA)).status, 200);
  });

  test('mudar o que se partilha vale na leitura seguinte', async () => {
    const { idA, idB } = await liga(), n = async () => injected(await (await ver(B, idB)).text(), 'TREE').people.filter(p => p.n).length, antes = await n();
    await post(A, '/api/ligacoes/' + idA, { vivos: 'nomes' });
    assert.ok(await n() > antes);
  });
});

describe('o que vem da outra árvore não é de confiança', () => {
  beforeEach(novo);

  test('campos estranhos, HTML, ciclos e ids inválidos', async () => {
    const mau = '<img src=x onerror=alert(1)></script><script>alert(2)</script>';
    const p = (id, r, o = {}) => ({ id, r, x: 0, s: 'p', g: 'm', n: 'Fulano ' + id, ...o });
    const c = await convite(), chave = 'a'.repeat(64);
    const manda = arvore => A.fetchAs(null, new URL(c.url).pathname, { method: 'POST', json: { password: c.password, origem: OUTRA, id: 'b'.repeat(32), chave, arvore } });
    for (const x of [null, {}, { v: 2, people: [] }, { v: 1, people: [] }, { v: 1, people: [p('A"B', 1)] }, { v: 1, people: [p('a', 1), p('a', 2)] }, { v: 1, people: [p('a', 1e9)] }]) assert.equal((await manda(x)).status, 400);
    const r = await manda({ v: 1, titulo: mau, raiz: 'a', people: [p('a', 1, { n: mau, bio: mau, foto: 1, soc: [['x', 'javascript:alert(1)']], src: [['x', 'javascript:alert(1)']], b: mau }), p('b', 2)], couples: [['a', null, ['b', 'zz']], ['b', null, ['a']], ['a', 'a', ['b']]], sibl: [['a', 'a']], cas: { 'a|b': mau } });
    assert.equal(r.status, 200);
    rede.baixo.add(new URL(OUTRA).host);
    const h = await (await ver(A, lista(A)[0])).text(), t = injected(h, 'TREE');
    assert.ok(!h.includes(mau));
    assert.deepEqual(Object.keys(t.people[0]).sort(), ['g', 'id', 'n', 'r', 's', 'sh', 'x']);
    assert.ok(!t.couples.some(([a, , k]) => a === 'z_b' && k.includes('z_a')), 'ciclo');
    assert.deepEqual([t.sibl, t.cas], [[], {}]);
  });
});

describe('pessoas em comum', () => {
  const P = (id, n, o = {}) => ({ id, n, ...o });
  const um = (a, b, ca = [], cb = []) => comuns({ people: a, couples: ca }, { people: b, couples: cb });

  test('grafias antigas do mesmo nome', () => {
    for (const [a, b] of [['Manoel Queiroz', 'Manuel Queirós'], ['Thereza de Jesus', 'Teresa Jesus'], ['Ignácio Mello', 'Inácio Melo'], ['Joaquina Baptista', 'joaquina BAPTISTA']]) assert.deepEqual(palavras(a), palavras(b), a);
  });
  test('só o nome não chega', () => assert.deepEqual(um([P('a', 'Maria de Jesus')], [P('z', 'Maria de Jesus')]), []));
  test('nome e data de nascimento: provável', () => {
    const [c] = um([P('a', 'Manoel Lopes', { b: '1850-01-02' })], [P('z', 'Manuel Lopes', { b: '1850-01-02' })]);
    assert.equal(c.certeza, 'provavel');
    assert.ok(c.razoes.includes('mesma data de nascimento'));
  });
  test('datas que não batem certo afastam', () => assert.deepEqual(um([P('a', 'Manuel Lopes Dias', { b: '1850-01-02', pl: 'Vila' })], [P('z', 'Manuel Lopes Dias', { b: '1880-01-02', pl: 'Vila' })]), []));
  test('pais e cônjuge com o mesmo nome contam sem datas', () => {
    const l = id => [P(id, 'Rosa Alva'), P(id + 'p', 'José Alva'), P(id + 'm', 'Ana Pires'), P(id + 'c', 'Luís Seco')], c = id => [[id + 'p', id + 'm', [id]], [id, id + 'c', []]];
    const r = um(l('a'), l('z'), c('a'), c('z')).find(x => x.l === 'a');
    assert.equal(r.certeza, 'provavel');
    assert.ok(r.razoes.includes('mesmos pais') && r.razoes.includes('mesmo cônjuge'));
  });
  test('com dois homónimos iguais não se escolhe nenhum com certeza', () => {
    const r = um([P('a', 'Manuel Lopes', { b: '1850-01-02' })], [P('y', 'Manuel Lopes', { b: '1850-01-02' }), P('z', 'Manuel Lopes', { b: '1850-01-02' })]);
    assert.equal(r.length, 1);
    assert.equal(r[0].certeza, 'possivel');
  });
});

describe('no browser', () => {
  let browser, server;
  before(async () => { await novo(); browser = await chromium.launch(); server = await serve(A); });
  after(async () => { await server?.close(); await browser?.close(); });

  test('partilhar, ligar, ver com realce, confirmar, saltar e cortar', async () => {
    const SHOT = process.env.SHOTS, foto = async (p, n) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, n + '.png') }); };
    const p = await browser.newPage({ viewport: { width: 1300, height: 950 } }), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.accept());
    await p.goto(server.url);
    await p.click('#t-ex');
    await p.click('#ligC');
    await p.waitForSelector('#ligP b');
    await foto(p, '1-partilhar');
    await p.click('#lgf [type=submit]');
    const url = await p.inputValue('#lgu'), password = await p.inputValue('#lgp');
    await foto(p, '2-convite');
    await p.click('#dlgx');
    await liga({}, { url, password });

    await p.reload();
    await p.waitForSelector('#ligB:not([hidden]) a');
    assert.ok(await p.locator('#stage .p.comum').count() > 0);
    const l = (await (await adm(A, '/api/ligadas')).json())[0].comuns.find(c => c.certeza === 'provavel').l;
    await p.goto(server.url + '/#-/' + l);
    await p.reload();
    await p.waitForSelector('#info .comT');
    await foto(p, '3-realce');
    await p.click('#t-ex');
    await p.waitForSelector('#ligl [data-lx]');
    await p.locator('#ligl').scrollIntoViewIfNeeded();
    await foto(p, '4-configuracoes');

    await p.goto(server.url + '/#-/' + l);
    await p.reload();
    await p.click('#info .comT a');
    await p.waitForURL(/\/ligada\//);
    await p.waitForSelector('#stage .p.comum');
    assert.match(await p.locator('#ligB').innerText(), /só de leitura/);
    assert.equal(await p.locator('#p-adm, #shares, #t-cont').count(), 0);
    assert.ok(await p.locator('#info .comT').count() > 0, 'salta para a pessoa em comum');
    await p.click('#ligB summary');
    await foto(p, '5-ligada');
    await p.locator('[data-lc="1"]').first().click();
    await p.waitForSelector('#ligB [data-lc=""]', { state: 'attached' });
    await p.setViewportSize({ width: 390, height: 844 });
    await foto(p, '6-telemovel');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem scroll horizontal');
    await p.setViewportSize({ width: 1300, height: 950 });
    for (const t of await p.locator('[role=tab]').all()) await t.click();

    await p.click('#ligB a.mk2');
    await p.click('#t-ex');
    await p.click('#ligl [data-lx]');
    await p.waitForFunction(() => !document.querySelector('#ligl [data-lx]') && document.getElementById('ligB').hidden);
    assert.deepEqual(lista(A), []);
    assert.ok((await estado(B)).ligacoes[0].cortada);
    assert.deepEqual(errs, []);
    await p.close();
  });

  test('um link partilhado sem o casal central abre sem erros', async () => {
    const c = TREE.config.egos.slice(0, 2).map(e => e.id), id = TREE.people.find(p => p.n && !c.includes(p.id)).id;
    const s = await (await post(A, '/api/share', { ids: [id], label: 'Ramo', ttl: 24 })).json(), t = s.t || s.url.split('/').pop();
    const p = await browser.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(server.url + '/p/' + t);
    await p.waitForSelector('#info h2');
    assert.deepEqual(errs, []);
    await p.close();
  });

  test('quem não é administrador não tem a parte de ligar', async () => {
    const h = await (await A.fetchAs(USER, '/')).text();
    assert.ok(!h.includes('id="ligC"') && !h.includes('id="ligl"'));
  });
});
