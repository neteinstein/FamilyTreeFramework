// A página no browser (Playwright), servida pelo Worker com dados fictícios.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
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
  await p.waitForSelector('#stage .p');
  return p;
}
const done = async p => { assert.deepEqual(p.errs, [], 'erros de JavaScript'); await p.close(); };
const card = async (p, id) => { await p.click(`#stage .p[data-id=${id}]`, { force: true }); return p.locator('#info').innerText(); };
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

describe('página aberta diretamente (dist/preview.html)', () => {
  let p;
  before(async () => { p = await open(null, pathToFileURL(path.join(ROOT, 'dist/preview.html')).href, { width: 1500, height: 1000 }); });
  after(async () => done(p));

  test('aniversários: "Só vivos" esconde quem já morreu e volta a mostrar', async () => {
    await p.click('#t-bd');
    const mortos = () => p.locator('#bdm li:not(.wd)').filter({ hasText: '† ' }).count();
    const antes = await mortos();
    assert.ok(antes > 0, 'há falecidos na lista dos meses');
    await p.check('#bdVivos');
    assert.equal(await mortos(), 0);
    for (const t of await p.locator('#bdm li.wd').allInnerTexts()) assert.ok(!t.includes('† '), t);
    await p.uncheck('#bdVivos');
    assert.equal(await mortos(), antes);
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

  test('antepassados comuns: sem ramos que se cruzem, nada fica marcado e a legenda fica escondida', async () => {
    for (const ego of await p.locator('#egoSel option').evaluateAll(l => l.map(o => o.value))) {
      await p.selectOption('#egoSel', ego);
      assert.equal(await p.locator('#stage .p.meet').count(), 0, ego);
      assert.equal(await p.locator('#meetLg').isVisible(), false, ego);
      assert.equal(await p.locator('#stage .p.both').count(), 0, ego);
      assert.equal(await p.locator('#bothLg').isVisible(), false, ego);
    }
    await p.selectOption('#egoSel', await p.locator('#egoSel option').first().getAttribute('value'));
  });

  // Esquemas: a escolha no topo da página muda só o desenho; a árvore completa continua a ser a de partida.
  const eqs = () => p.locator('#esqC .eq').evaluateAll(l => l.map(b => b.dataset.id));
  const ancs = (id, max = 99) => {
    const pais = x => (TREE.couples.find(c => c[2].includes(x)) || []).slice(0, 2).filter(Boolean);
    const out = new Set(); let nivel = [id];
    for (let g = 0; g < max && nivel.length; g++) { nivel = [...new Set(nivel.flatMap(pais))]; nivel.forEach(x => out.add(x)); }
    return [...out];
  };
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
    for (const id of ancs('ana', 8)) assert.ok(ids.includes(id), id);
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
    const n = await p.locator('#stage .p.onp').count();
    assert.ok(n > 1, 'há caixas realçadas');
    assert.equal(await p.locator('#hlN').isVisible(), true);
    assert.equal(await p.locator('#hlN').innerText(), n + ' caixas realçadas');
    await p.uncheck('#hlT');
    assert.equal(await p.locator('#hlN').isVisible(), false);
    await p.check('#hlT');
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
    // Com os ascendentes da Ana escondidos, a árvore toda numa A0: o que se vê encosta-se à esquerda, sem gerações vazias, e é ampliado.
    await p.click('#stage .p[data-id=ana]');
    await p.click('#info [data-up]');
    const visUp = await vis();
    assert.ok(visUp < antes, 'ascendentes escondidos');
    await p.click('#t-ex');
    await p.selectOption('#prtPart', ''); await p.selectOption('#prtTam', 'a0');
    await p.click('#prt');
    await p.waitForFunction(() => window.__printed === 2);
    await p.evaluate(() => dispatchEvent(new Event('beforeprint')));
    const box = await p.evaluate(() => { const t = getComputedStyle(document.getElementById('stage')).transform; const z = document.getElementById('sizer').getBoundingClientRect(); return { t, h: z.height, w: z.width }; });
    assert.match(box.t, /matrix\([\d.]+, 0, 0, [\d.]+, 0, -[\d.]+\)/, 'subido para cortar as gerações vazias: ' + box.t);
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
    const overlaps = await p.evaluate(() => {
      const bs = [...document.querySelectorAll('#stage .p:not(.hid)')].map(b => ({ id: b.dataset.id, l: parseFloat(b.style.left), t: b.style.top }));
      const o = [];
      bs.forEach((a, i) => bs.slice(i + 1).forEach(c => { if (a.t === c.t && Math.abs(c.l - a.l) < 156) o.push(a.id + '/' + c.id); }));
      return o;
    });
    assert.deepEqual(overlaps, []);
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

  test('tab Mapas: filtro só com ascendentes e descendentes diretos de uma pessoa', async () => {
    await p.click('#t-map');
    const n = async () => p.evaluate(() => [...document.querySelectorAll('#maps .map:first-of-type g.pin text')].reduce((a, t) => a + Number(t.textContent), 0));
    const all = await n();
    await p.selectOption('#mapw', 'l');
    await p.selectOption('#mapp', 'man');
    const line = await n();
    assert.ok(line > 0 && line < all, `linha direta (${line}) menor que todas (${all})`);
    await p.selectOption('#mapw', '');
    assert.equal(await n(), all);
    await p.click('#t-arvore');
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
    await p.reload(); await p.waitForSelector('#stage .p');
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
    await p.locator('[data-fe="silvia@example.test"]').click();
    await p.check('#fef input[value=bea]');
    await p.click('#fef button[type=submit]');
    await p.waitForTimeout(300);
    assert.match(await p.locator('[data-fe="silvia@example.test"]').innerText(), /Beatriz/);
    await done(p);

    const q = await open('silvia@example.test');
    assert.deepEqual(await q.locator('#stage .p.col').evaluateAll(l => l.map(b => b.dataset.id)), ['bea']);
    await q.locator('#stage .p[data-id=bea]').click();
    await q.reload();
    await q.waitForSelector('#stage .p');
    assert.equal(await q.locator('#stage .p.col').count(), 0, 'o que a pessoa abriu fica aberto na sessão');
    await done(q);
  });
});
