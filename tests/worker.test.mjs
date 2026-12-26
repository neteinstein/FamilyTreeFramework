// Worker: login, página, API e links partilhados (sem browser).
import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, FIXTURE, HOST, TREE, USER, injected, jwt, setup } from './helpers.mjs';

let ctx;
beforeEach(async () => { ctx = await setup(); });
const as = (email, p, o) => ctx.fetchAs(email, p, o);
const page = async email => (await as(email, '/')).text();
const CRED = '<footer class="band cred"><p>Árvore de Família por <a href="https://pedrovicente.pt" target="_blank" rel="noopener">Pedro Vicente</a></p></footer>';
const share = async (ids, o = {}) => (await as(ADMIN, '/api/share', { method: 'POST', json: { ids, label: 'Ramo', ttl: 24, ...o } })).json();

describe('login (Cloudflare Access)', () => {
  test('sem token, token de outra aplicação, expirado ou adulterado: 403', async () => {
    const good = await jwt(ADMIN);
    const cases = {
      'sem token': null,
      'outra aplicação': await jwt(ADMIN, { aud: ['x'] }),
      'outro emissor': await jwt(ADMIN, { iss: 'https://evil.cloudflareaccess.com' }),
      'expirado': await jwt(ADMIN, { exp: Math.floor(Date.now() / 1000) - 10 }),
      'adulterado': good.slice(0, -4) + 'AAAA',
      'lixo': 'a.b.c',
    };
    for (const [name, t] of Object.entries(cases)) {
      const r = await ctx.worker.fetch(new Request(HOST + '/', { headers: t ? { 'cf-access-jwt-assertion': t } : {} }), ctx.env);
      assert.equal(r.status, 403, name);
      assert.ok(!(await r.text()).includes('const TREE'), name + ': mostrou a árvore');
    }
  });

  test('token no cookie CF_Authorization também serve', async () => {
    const r = await ctx.worker.fetch(new Request(HOST + '/', { headers: { cookie: 'a=1; CF_Authorization=' + (await jwt(USER)) } }), ctx.env);
    assert.equal(r.status, 200);
  });

  test('rotas desconhecidas pedem login antes de dar 404', async () => {
    assert.equal((await as(null, '/nada')).status, 403);
    assert.equal((await as(USER, '/nada')).status, 404);
  });

  test('robots.txt sem login', async () => {
    const r = await as(null, '/robots.txt');
    assert.equal(r.status, 200);
    assert.equal(await r.text(), 'User-agent: *\nDisallow: /');
  });

  test('cabeçalhos de segurança', async () => {
    const r = await as(USER, '/');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.match(r.headers.get('x-robots-tag'), /noindex/);
  });
});

describe('página principal', () => {
  test('rodapé com o crédito, o link do autor e o de ajudar', async () => {
    assert.ok((await page(USER)).includes(CRED));
  });
  test('tem a árvore toda, a API ligada e quem está a ver', async () => {
    const h = await page(USER);
    assert.equal(injected(h, 'TREE').people.length, TREE.people.length);
    assert.equal(injected(h, 'API'), true);
    assert.equal(injected(h, 'WHO'), USER);
    assert.equal(injected(h, 'ME'), 'rui');
  });

  test('o email do login abre centrado na pessoa certa (sem distinguir maiúsculas)', async () => {
    assert.equal(injected(await page('Luis@Example.TEST'), 'ME'), 'luis');
    assert.equal(injected(await page('marta@example.test'), 'ME'), 'marta');
    assert.equal(injected(await page('ninguem@example.test'), 'ME'), '');
  });

  test('utilizador normal não vê moradas, emails, profissões nem o separador Acessos', async () => {
    const h = await page(USER);
    assert.equal(injected(h, 'CONTACT'), null);
    assert.ok(!h.includes('id="p-adm"'));
    for (const e of Object.keys(FIXTURE.pessoas)) if (e !== USER) assert.ok(!h.includes(e), 'fuga de ' + e);
    for (const m of Object.values(FIXTURE.moradas)) assert.ok(!h.includes(m), 'fuga de morada');
    for (const p of Object.values(FIXTURE.profissoes)) assert.ok(!h.includes(p), 'fuga de profissão');
  });

  test('o administrador vê tudo', async () => {
    const h = await page(ADMIN), c = injected(h, 'CONTACT'), pm = injected(h, 'PERM');
    assert.ok(h.includes('id="p-adm"'));
    assert.equal(pm.admin, true);
    assert.equal(c.rob.a, FIXTURE.moradas.rob);
    assert.equal(c.ana.pf, FIXTURE.profissoes.ana);
    assert.deepEqual(c.ana.e.sort(), ['admin@example.test', 'ana.outra@example.test']);
  });

  test('texto editado com $\' $& </script> e U+2028 não estraga a página', async () => {
    const sem = (await page(USER)).split('</script>').length;
    const note = "a $' b $& c $` </script><script>alert(1)</script> \u2028 /*API*/false";
    assert.equal((await as(ADMIN, '/api/edit', { method: 'POST', json: { id: 'nuno', f: { note } } })).status, 200);
    const h = await page(USER);
    assert.equal(injected(h, 'EDITS').nuno.note, note);
    assert.equal(injected(h, 'API'), true);
    assert.equal(h.split('</script>').length, sem, 'a nota não pode acrescentar um </script>');
  });
});

describe('editar', () => {
  const edit = (email, body, headers) => as(email, '/api/edit', { method: 'POST', json: body, headers });

  test('grava, regista no log e chega à página sem quem editou', async () => {
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '1970-01-17', pl: '  Estremoz ' } })).status, 200);
    const e = ctx.DATA.json('edits').nuno;
    assert.equal(e.b, '1970-01-17');
    assert.equal(e.pl, 'Estremoz');
    assert.equal(e._by, USER);
    assert.equal(ctx.DATA.json('log')[0].by, USER);
    const h = await page(USER);
    assert.deepEqual(injected(h, 'EDITS').nuno, { b: '1970-01-17', pl: 'Estremoz' });
    assert.ok(!h.includes('_by'));
  });

  test('recusa pedidos de outro site (CSRF)', async () => {
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '1970-01-17' } }, { origin: 'https://evil.com' })).status, 403);
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '1970-01-17' } }, { origin: HOST })).status, 200);
  });

  test('valida pessoa, campos, tamanhos e datas', async () => {
    assert.equal((await edit(USER, { id: 'zzz', f: { b: '1970-01-01' } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno', f: { evil: 'x' } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno', f: { sh: 'x'.repeat(41) } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno', f: { b: '17/01/1970' } })).status, 400);
    assert.equal((await edit(USER, { id: 'nuno' })).status, 400);
    assert.equal((await as(USER, '/api/edit', { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } })).status, 400);
    assert.equal((await as(USER, '/api/edit')).status, 404);
    assert.equal(ctx.DATA.json('edits'), null);
  });

  test('profissões só com a permissão profissoes', async () => {
    assert.equal((await edit(USER, { id: 'ana', f: { pf: 'X' } })).status, 403);
    await as(ADMIN, '/api/admin', { method: 'POST', json: { email: USER, perm: 'profissoes', on: true } });
    assert.equal((await edit(USER, { id: 'gon', f: { pf: 'Arquiteto' } })).status, 200);
    assert.equal(injected(await page(USER), 'CONTACT').gon.pf, 'Arquiteto');
    // a profissão editada não vai em EDITS, por isso quem não tem a permissão não a vê
    const other = await page('carlos@example.test');
    assert.ok(!other.includes('Arquiteto'));
  });
});

describe('fotografias', () => {
  const jpg = new Uint8Array([255, 216, 255, 1, 2, 3]);
  const up = (email, id, body, type = 'image/jpeg') => as(email, '/api/foto/' + id, { method: 'POST', body, headers: { 'content-type': type } });

  test('carregar, ver e apagar', async () => {
    assert.equal((await up(USER, 'nuno', jpg)).status, 200);
    const r = await as(USER, '/foto/nuno');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
    assert.equal((await r.arrayBuffer()).byteLength, jpg.length);
    assert.equal(typeof ctx.DATA.json('edits').nuno.foto, 'number');
    assert.equal((await as(null, '/foto/nuno')).status, 403);
    assert.equal((await as(USER, '/api/foto/nuno', { method: 'DELETE' })).status, 200);
    assert.equal((await as(USER, '/foto/nuno')).status, 404);
  });

  test('recusa formato, tamanho, pessoa e método errados', async () => {
    assert.equal((await up(USER, 'nuno', jpg, 'image/gif')).status, 415);
    assert.equal((await up(USER, 'nuno', new Uint8Array(600001))).status, 413);
    assert.equal((await up(USER, 'nuno', new Uint8Array(0))).status, 413);
    assert.equal((await up(USER, 'zzz', jpg)).status, 404);
    assert.equal((await as(USER, '/api/foto/nuno', { method: 'PUT', body: jpg })).status, 405);
    assert.equal((await as(USER, '/foto/..%2Fedits')).status, 404);
  });
});

describe('links partilhados', () => {
  test('criar, listar, abrir e revogar', async () => {
    const ids = ['rob', 'lou', 'c1', 'c2', 'c3'];
    const { t, exp } = await share(ids, { label: 'Ramo do Roberto' });
    assert.match(t, /^[0-9a-f]{32}$/);
    assert.ok(Date.parse(exp) > Date.now());
    const list = await (await as(ADMIN, '/api/share')).json();
    assert.equal(list.length, 1);
    assert.equal(list[0].n, ids.length);
    assert.equal(ctx.DATA.store.get('share:' + t).o.expirationTtl, 24 * 3600);

    const r = await as(null, '/p/' + t);
    assert.equal(r.status, 200);
    const h = await r.text();
    assert.deepEqual(injected(h, 'TREE').people.map(p => p.id).sort(), [...ids].sort());
    assert.equal(injected(h, 'SHARE').label, 'Ramo do Roberto');
    assert.equal(injected(h, 'API'), false);

    assert.equal((await as(ADMIN, '/api/share/' + t, { method: 'DELETE' })).status, 200);
    assert.equal((await as(null, '/p/' + t)).status, 404);
  });

  test('a página partilhada não tem nada privado', async () => {
    await as(ADMIN, '/api/edit', { method: 'POST', json: { id: 'lou', f: { note: 'Nota editada' } } });
    await as(ADMIN, '/api/edit', { method: 'POST', json: { id: 'ana', f: { note: 'Nota de fora do ramo' } } });
    const { t } = await share(['rob', 'lou', 'c1']);
    const h = await (await as(null, '/p/' + t)).text();
    assert.ok(h.includes('Nota editada'));
    assert.ok(!h.includes('Nota de fora do ramo'));
    for (const s of ['@example.test', '_by', 'id="p-adm"', 'id="pubx"', '<!--PRIV-->', ...Object.values(FIXTURE.moradas), ...Object.values(FIXTURE.profissoes)]) {
      assert.ok(!h.includes(s), 'fuga: ' + s);
    }
    const tree = injected(h, 'TREE');
    // Fora dos dados do link (onde as notas podem falar de outros), a página não tem nomes.
    const rest = h.replace(/const TREE=\{[\s\S]*?\};\n/, '');
    assert.notEqual(rest.length, h.length);
    for (const name of TREE.people.filter(p => !['rob', 'lou', 'c1'].includes(p.id)).map(p => p.n).filter(n => n && n.includes(' '))) {
      // Nomes de uma palavra também são nomes próprios que o app.js conhece.
      assert.ok(!rest.includes(name), 'nome de fora do ramo: ' + name);
    }
    for (const [a, b, kids] of tree.couples) for (const x of [a, b, ...kids]) if (x) assert.ok(['rob', 'lou', 'c1'].includes(x));
    assert.deepEqual(tree.cas, { 'rob|lou': TREE.cas['rob|lou'] }, 'só o casamento do casal do link');
    assert.match(h, /<select id="egoSel"><\/select>/);
    assert.ok(h.includes(CRED), 'o crédito do rodapé também vai nos links partilhados');
  });

  test('fotografias: só as das pessoas do link', async () => {
    await as(ADMIN, '/api/foto/rob', { method: 'POST', body: new Uint8Array([1]), headers: { 'content-type': 'image/png' } });
    await as(ADMIN, '/api/foto/ana', { method: 'POST', body: new Uint8Array([1]), headers: { 'content-type': 'image/png' } });
    const { t } = await share(['rob']);
    assert.equal((await as(null, `/p/${t}/foto/rob`)).status, 200);
    assert.equal((await as(null, `/p/${t}/foto/ana`)).status, 404);
    assert.equal((await as(null, `/p/${t}/outra`)).status, 404);
  });

  test('links inválidos, expirados e métodos errados', async () => {
    assert.equal((await as(null, '/p/' + '0'.repeat(32))).status, 404);
    assert.equal((await as(null, '/p/zzz')).status, 404);
    assert.equal((await as(null, '/p')).status, 404);
    const { t } = await share(['rob']);
    assert.equal((await as(null, '/p/' + t, { method: 'POST' })).status, 405);
    const s = ctx.DATA.json('share:' + t);
    ctx.DATA.setJson('share:' + t, { ...s, exp: new Date(Date.now() - 1000).toISOString() });
    assert.equal((await as(null, '/p/' + t)).status, 410);
    assert.equal((await as(null, `/p/${t}/foto/rob`)).status, 410);
    assert.equal((await (await as(ADMIN, '/api/share')).json()).length, 0);
  });

  test('validade só 1, 8, 24 ou 168 horas', async () => {
    for (const ttl of [undefined, 0, 2, '24x', 9999]) {
      assert.equal((await as(ADMIN, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl } })).status, 400, String(ttl));
    }
    for (const ttl of [1, 8, 24, 168, '8']) {
      assert.equal((await as(ADMIN, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl } })).status, 200, String(ttl));
    }
  });

  test('pessoas inválidas', async () => {
    for (const ids of [[], ['zzz'], 'rob', Array(201).fill('rob')]) {
      assert.equal((await as(ADMIN, '/api/share', { method: 'POST', json: { ids, ttl: 24 } })).status, 400);
    }
  });

  test('só quem criou (ou o administrador) revoga', async () => {
    const r = await as(USER, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl: 24 } });
    const { t } = await r.json();
    assert.equal((await as('carlos@example.test', '/api/share/' + t, { method: 'DELETE' })).status, 403);
    assert.equal((await as(USER, '/api/share/' + t, { method: 'DELETE' })).status, 200);
    const { t: t2 } = await (await as(USER, '/api/share', { method: 'POST', json: { ids: ['rob'], ttl: 24 } })).json();
    assert.equal((await as(ADMIN, '/api/share/' + t2, { method: 'DELETE' })).status, 200);
    assert.equal((await as(ADMIN, '/api/share/xyz', { method: 'DELETE' })).status, 400);
  });
});

describe('configurações (administrador)', () => {
  const set = (email, titulo) => as(email, '/api/config', { method: 'POST', json: { titulo } });
  test('só o administrador muda o título', async () => {
    assert.equal((await as(USER, '/api/config')).status, 403);
    assert.equal((await set(USER, 'X')).status, 403);
  });
  test('o título vai para a página de todos, escapado, e vazio volta ao de origem', async () => {
    const orig = (await page(USER)).match(/<title>([^<]*)<\/title>/)[1];
    assert.equal((await set(ADMIN, '  Família <b>Teste</b>  ')).status, 200);
    assert.deepEqual(await (await as(ADMIN, '/api/config')).json(), { titulo: 'Família <b>Teste</b>' });
    const h = await page(USER);
    assert.match(h, /<title>Família &lt;b&gt;Teste&lt;\/b&gt;<\/title>/);
    assert.match(h, /<h1[^>]*>Família &lt;b&gt;Teste&lt;\/b&gt;<\/h1>/);
    assert.equal((await set(ADMIN, 'x'.repeat(121))).status, 400);
    assert.equal((await as(ADMIN, '/api/config', { method: 'POST', json: { titulo: 3 } })).status, 400);
    assert.equal((await set(ADMIN, '')).status, 200);
    assert.equal((await page(USER)).match(/<title>([^<]*)<\/title>/)[1], orig);
  });
});

describe('acessos (administrador)', () => {
  const set = (email, body) => as(email, '/api/admin', { method: 'POST', json: body });

  test('só o administrador', async () => {
    assert.equal((await as(USER, '/api/admin')).status, 403);
    assert.equal((await set(USER, { email: USER, perm: 'moradas', on: true })).status, 403);
  });

  test('lista quem tem acesso', async () => {
    const l = await (await as(ADMIN, '/api/admin')).json();
    assert.deepEqual(l.map(x => x.email), FIXTURE.comAcesso);
    assert.equal(l[0].admin, true);
    assert.equal(l.find(x => x.email === USER).id, 'rui');
    assert.deepEqual(l.find(x => x.email === USER).p, { tudo: true, moradas: false, emails: false, editar: true, partilhar: true, profissoes: false, admin: false, fechar: [], ocultar: [] });
  });

  test('dar e tirar permissões muda o que a pessoa vê e pode fazer', async () => {
    assert.equal((await set(ADMIN, { email: USER, perm: 'moradas', on: true })).status, 200);
    assert.equal((await set(ADMIN, { email: USER, perm: 'editar', on: false })).status, 200);
    assert.equal((await set(ADMIN, { email: USER, perm: 'partilhar', on: false })).status, 200);
    const c = injected(await page(USER), 'CONTACT');
    assert.equal(c.rob.a, FIXTURE.moradas.rob);
    assert.equal(c.rob.e, undefined);
    assert.equal((await as(USER, '/api/edit', { method: 'POST', json: { id: 'rui', f: { note: 'x' } } })).status, 403);
    assert.equal((await as(USER, '/api/foto/rui', { method: 'DELETE' })).status, 403);
    assert.equal((await as(USER, '/api/share')).status, 403);
    assert.equal(ctx.DATA.json('log').length, 3);
  });

  test('pedidos inválidos', async () => {
    assert.equal((await set(ADMIN, { email: USER, perm: 'moradas', on: 'sim' })).status, 400);
    assert.equal((await set(ADMIN, { email: 'sem-arroba', perm: 'moradas', on: true })).status, 400);
    assert.equal((await set(ADMIN, { email: ADMIN, perm: 'emails', on: false })).status, 400);
    assert.equal((await as(ADMIN, '/api/admin', { method: 'DELETE' })).status, 405);
  });

  test('ramos fechados (fechar), também para o próprio administrador', async () => {
    assert.equal((await set(ADMIN, { email: 'Silvia@Example.test', perm: 'fechar', ids: ['bea', 'cla', 'bea'] })).status, 200);
    assert.deepEqual(injected(await page('silvia@example.test'), 'PERM').fechar, ['bea', 'cla']);
    assert.equal((await set(ADMIN, { email: ADMIN, perm: 'fechar', ids: ['bea'] })).status, 200);
    assert.deepEqual(injected(await page(ADMIN), 'PERM').fechar, ['bea']);
    assert.equal((await set(ADMIN, { email: USER, perm: 'fechar', ids: ['<x>'] })).status, 400);
    assert.equal((await set(ADMIN, { email: USER, perm: 'fechar', ids: 'bea' })).status, 400);
  });

  test('ramos ocultos: a pessoa não recebe nada de quem está neles', async () => {
    const H = ['hug', 'marta', 'mat'], visto = async e => injected(await page(e), 'TREE');
    const post = (e, u, json) => as(e, u, { method: 'POST', json });
    ctx.DATA.setJson('edits', { marta: { note: 'segredo-oculto' } });
    await as(ADMIN, '/api/foto/mat', { method: 'POST', headers: { 'content-type': 'image/png' }, body: new Uint8Array([1, 2]) });
    const { t: link } = await (await post(ADMIN, '/api/share', { ids: H, label: 'L', ttl: 1 })).json();
    await set(ADMIN, { email: USER, perm: 'emails', on: true });
    assert.equal((await as(USER, '/foto/mat')).status, 200);
    assert.ok((await (await as(USER, '/api/share')).json()).some(s => s.t === link));

    assert.equal((await set(ADMIN, { email: USER, perm: 'ocultar', ids: ['marta'] })).status, 200);
    const h = await page(USER), T = injected(h, 'TREE'), ids = new Set(T.people.map(q => q.id));
    assert.deepEqual(TREE.people.map(q => q.id).filter(x => !ids.has(x)).sort(), H);
    assert.ok(!T.couples.flat(2).concat(T.sibl.flat(), T.jump.map(j => j[0])).some(x => H.includes(x)));
    assert.ok(!Object.keys({ ...T.cas, ...T.casn }).some(k => k.split('|').some(x => H.includes(x))));
    assert.ok(!h.includes('segredo-oculto'));
    assert.ok(!H.some(x => x in injected(h, 'CONTACT')));
    assert.equal(injected(h, 'PERM').ocultar, undefined, 'a página não diz que há ramos ocultos');

    assert.equal((await as(USER, '/foto/mat')).status, 404);
    assert.equal((await post(USER, '/api/edit', { id: 'marta', f: { note: 'x' } })).status, 400);
    assert.equal((await as(USER, '/api/foto/mat', { method: 'DELETE' })).status, 404);
    assert.equal((await post(USER, '/api/share', { ids: [T.people[0].id, 'marta'], ttl: 1 })).status, 400);
    assert.ok(!(await (await as(USER, '/api/share')).json()).some(s => s.t === link), 'o link com ocultos não aparece');

    assert.equal((await visto(ADMIN)).people.length, TREE.people.length, 'as outras pessoas veem tudo');
    assert.equal((await set(ADMIN, { email: USER, perm: 'ocultar', ids: [] })).status, 200);
    assert.equal((await visto(USER)).people.length, TREE.people.length, 'desocultar repõe tudo');
  });

  test('ramos ocultos: só o administrador, nunca a própria pessoa nem o casal central', async () => {
    const oc = (por, email, ids) => set(por, { email, perm: 'ocultar', ids }).then(r => r.status);
    assert.equal(await oc(USER, USER, []), 403);
    assert.equal(await oc(ADMIN, ADMIN, ['marta']), 400);
    assert.equal(await oc(ADMIN, USER, ['fer']), 400);
    assert.equal(await oc(ADMIN, USER, ['naoexiste']), 400);
    assert.equal(await oc(ADMIN, USER, 'marta'), 400);
  });

  test('sem "ver tudo" só se vê a família direta', async () => {
    const ve = async e => new Set(injected(await page(e), 'TREE').people.map(q => q.id));
    const T = TREE.couples, pais = x => T.filter(c => c[2].includes(x)).flatMap(c => [c[0], c[1]]).filter(Boolean), filhos = x => T.filter(c => c[0] === x || c[1] === x).flatMap(c => c[2]);
    const conj = x => T.filter(c => c[0] === x || c[1] === x).flatMap(c => [c[0], c[1]]).filter(Boolean);
    const fecho = (de, f) => { const S = new Set(de), q = [...de]; while (q.length) for (const y of f(q.pop())) if (!S.has(y)) { S.add(y); q.push(y); } return S; };
    for (const e of FIXTURE.comAcesso.filter(e => !['ana', 'rui'].includes(FIXTURE.pessoas[e]))) {
      const eu = FIXTURE.pessoas[e], v = await ve(e);
      const irm = [...pais(eu).flatMap(filhos), ...TREE.sibl.filter(l => l.includes(eu)).flat()];
      const desce = fecho([eu, ...irm], filhos), certo = new Set([...fecho([eu], pais), ...desce, ...[...desce].flatMap(conj)]);
      assert.deepEqual([...v].sort(), [...certo].sort(), e);
      const tios = pais(eu).flatMap(pais).flatMap(filhos).filter(x => !certo.has(x));
      assert.ok(!tios.some(x => v.has(x)), 'sem tios: ' + e);
    }
    assert.equal((await ve(USER)).size, TREE.people.length, 'o casal central vê tudo por omissão');
    assert.equal((await ve(ADMIN)).size, TREE.people.length);
  });

  test('administradores: têm tudo, gerem acessos, e os de origem não se tiram', async () => {
    const C = 'silvia@example.test';
    assert.equal((await as(C, '/api/admin')).status, 403);
    assert.ok(!(await page(C)).includes('id="p-adm"'), 'os acessos nem vão na página de quem não é administrador');
    assert.equal((await set(ADMIN, { email: C, perm: 'moradas', on: false })).status, 200);
    assert.equal((await set(ADMIN, { email: C, perm: 'admin', on: true })).status, 200);
    const h = await page(C), pm = injected(h, 'PERM');
    assert.ok(h.includes('id="p-adm"'));
    for (const k of ['admin', 'moradas', 'emails', 'editar', 'partilhar', 'profissoes']) assert.equal(pm[k], true, k);
    assert.equal(injected(h, 'TREE').people.length, TREE.people.length);
    assert.equal((await set(C, { email: USER, perm: 'emails', on: true })).status, 200);
    assert.equal((await set(C, { email: C, perm: 'admin', on: false })).status, 400, 'não se tira a si próprio');
    assert.equal((await set(C, { acao: 'remover', email: C })).status, 400);
    assert.equal((await set(C, { email: ADMIN, perm: 'admin', on: false })).status, 400);
    assert.equal((await set(C, { acao: 'remover', email: ADMIN })).status, 400);
    assert.equal((await set(ADMIN, { email: C, perm: 'editar', on: false })).status, 400, 'um administrador tem sempre tudo');
    assert.equal((await set(ADMIN, { email: C, perm: 'ocultar', ids: [] })).status, 400);
    assert.equal((await set(ADMIN, { email: C, perm: 'admin', on: false })).status, 200);
    assert.equal(injected(await page(C), 'PERM').moradas, false, 'volta ao que tinha');
    assert.equal((await as(C, '/api/admin')).status, 403);
  });

  test('adicionar e remover pessoas', async () => {
    const N = 'nova@example.test', regra = { id: 'r', name: 'Família', decision: 'allow', include: [{ email: { email: ADMIN } }], exclude: [], require: [] }, puts = [];
    const lista = async () => (await (await as(ADMIN, '/api/admin')).json()).find(u => u.email === N);
    assert.equal((await set(USER, { acao: 'adicionar', email: N })).status, 403);
    assert.equal((await set(ADMIN, { acao: 'adicionar', email: N, id: 'naoexiste' })).status, 400);
    assert.equal((await set(ADMIN, { acao: 'outra', email: N })).status, 400);
    assert.equal((await (await set(ADMIN, { acao: 'adicionar', email: 'Nova@Example.test', id: 'marta' })).json()).regra, 'sem', 'sem token, a regra fica por mudar');
    assert.equal((await lista()).id, 'marta');
    assert.equal(injected(await page(N), 'ME'), 'marta');
    await set(ADMIN, { email: N, perm: 'moradas', on: true });
    assert.equal((await set(ADMIN, { acao: 'remover', email: N })).status, 200);
    assert.equal((await as(N, '/')).status, 403, 'deixa logo de entrar');
    assert.equal((await as(N, '/api/share')).status, 403);
    assert.equal(await lista(), undefined);
    assert.equal((await set(ADMIN, { email: N, perm: 'moradas', on: true })).status, 400);

    const f = globalThis.fetch;
    let ok = true;
    globalThis.fetch = async (u, o) => {
      if (!String(u).startsWith('https://api.cloudflare.com/')) return f(u, o);
      assert.equal(o.headers.authorization, 'Bearer segredo');
      if (!ok) return Response.json({ success: false }, { status: 403 });
      if (o.method === 'PUT') { const b = JSON.parse(o.body); puts.push(b); regra.include = b.include; }
      return Response.json({ success: true, result: regra });
    };
    ctx.env.ACCESS_TOKEN = 'segredo';
    try {
      assert.equal((await (await set(ADMIN, { acao: 'adicionar', email: N })).json()).regra, 'feito');
      assert.deepEqual(puts[0], { name: 'Família', decision: 'allow', include: [{ email: { email: ADMIN } }, { email: { email: N } }], exclude: [], require: [] });
      assert.equal(injected(await page(N), 'PERM').moradas, false, 'começa com as permissões de origem');
      assert.equal((await (await set(ADMIN, { acao: 'remover', email: N })).json()).regra, 'feito');
      assert.deepEqual(regra.include, [{ email: { email: ADMIN } }]);
      ok = false;
      assert.equal((await set(ADMIN, { acao: 'adicionar', email: N })).status, 502);
      assert.equal(await lista(), undefined, 'se o Cloudflare recusar, não fica na lista');
    } finally { globalThis.fetch = f; delete ctx.env.ACCESS_TOKEN; }
  });

  test('a permissão "ver tudo" dá-se e tira-se', async () => {
    const C = 'silvia@example.test', n = async e => injected(await page(e), 'TREE').people.length;
    const antes = await n(C), fora = TREE.people.find(q => q.s === 'm' && q.id !== 'rui').id;
    assert.ok(antes < TREE.people.length);
    assert.equal((await as(C, '/api/edit', { method: 'POST', json: { id: fora, f: { note: 'x' } } })).status, 400, 'não edita quem não vê');
    assert.equal((await as(C, '/api/share', { method: 'POST', json: { ids: [fora], ttl: 1 } })).status, 400);
    assert.equal((await set(C, { email: C, perm: 'tudo', on: true })).status, 403);
    assert.equal((await set(ADMIN, { email: C, perm: 'tudo', on: true })).status, 200);
    assert.equal(await n(C), TREE.people.length);
    assert.equal(injected(await page(C), 'PERM').tudo, undefined, 'a página não diz se há pessoas escondidas');
    assert.equal((await set(ADMIN, { email: C, perm: 'tudo', on: false })).status, 200);
    assert.equal(await n(C), antes);
    assert.equal((await set(ADMIN, { email: USER, perm: 'tudo', on: false })).status, 200, 'também se tira a quem a tem por omissão');
    assert.ok(await n(USER) < TREE.people.length);
    await set(ADMIN, { email: USER, perm: 'tudo', on: true });
    // Uma escolha antiga (`verLado`) já não conta.
    const acl = ctx.DATA.json('acl');
    ctx.DATA.setJson('acl', { ...acl, [C]: { ...acl[C], tudo: undefined, verLado: true } });
    assert.equal(await n(C), antes);
  });
});

describe('a árvore como prenda', () => {
  let ctx;
  const as = async (e, p, o) => (ctx ??= await setup()).fetchAs(e, p, o);
  const T = TREE.couples, pais = x => T.filter(c => c[2].includes(x)).flatMap(c => [c[0], c[1]]).filter(Boolean);
  const cima = x => { const S = new Set([x]), q = [x]; while (q.length) for (const y of pais(q.pop())) if (!S.has(y)) { S.add(y); q.push(y); } return S; };

  test('só com login, a partir de quem nasceu até 1910 e de quem se pode ver', async () => {
    assert.equal((await as(null, '/api/prenda/gui')).status, 403);
    assert.equal((await as(ADMIN, '/api/prenda/man')).status, 400, 'nasceu depois de 1910');
    assert.equal((await as(ADMIN, '/api/prenda/naoexiste')).status, 404);
    assert.equal((await as(ADMIN, '/api/prenda/gui?parte=x')).status, 400);
    assert.equal((await as('silvia@example.test', '/api/prenda/gui')).status, 404, 'não exporta quem não vê');
  });

  test('leva os antepassados e as fotografias, e nada de vivos nem privado', async () => {
    await as(ADMIN, '/api/foto/gui', { method: 'POST', headers: { 'content-type': 'image/png' }, body: new Uint8Array([1, 2, 3]) });
    await as(ADMIN, '/api/foto/rtc', { method: 'POST', headers: { 'content-type': 'image/png' }, body: new Uint8Array([4]) });
    const r = await as(ADMIN, '/api/prenda/gui'), h = await r.text();
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-disposition'), /^attachment; filename="arvore-[a-z0-9-]+\.html"$/);
    assert.deepEqual(injected(h, 'TREE').people.map(p => p.id).sort(), [...cima('gui')].sort());
    assert.deepEqual(injected(h, 'SHARE').fotos, { gui: 'data:image/png;base64,AQID' });
    assert.deepEqual(Object.keys(injected(h, 'EDITS')), ['gui']);
    for (const k of ['PERM', 'CONTACT']) assert.equal(injected(h, k), null, k);
    assert.equal(injected(h, 'WHO'), '');
    assert.ok(!h.includes('example.test') && !h.includes('id="p-adm"'));
    for (const parte of ['baixo', 'tudo']) {
      const ids = injected(await (await as(ADMIN, '/api/prenda/gui?parte=' + parte)).text(), 'TREE').people.map(p => p.id);
      assert.ok(ids.length > 1);
      for (const id of Object.values(FIXTURE.pessoas)) assert.ok(!ids.includes(id), 'vivo no ficheiro: ' + id);
    }
  });
});

test('/sair e /entrar redirecionam', async () => {
  const r = await as(USER, '/sair');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), HOST + '/cdn-cgi/access/logout');
  assert.equal((await as(USER, '/entrar')).headers.get('location'), HOST + '/');
});
