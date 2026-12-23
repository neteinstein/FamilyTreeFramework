// Rascunhos de biografia e lacunas (scripts/biografias.mjs), com uma família de exemplo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { biografia, lacunas, indice, docBiografias, docLacunas, anoNasc, biosARever, perguntas, docPerguntas } from '../scripts/biografias.mjs';
import { TREE } from './helpers.mjs';

const tree = {
  people: [
    { id: 'jo', r: 0, x: 0, s: 'p', rel: 'Bisavô', n: 'João Exemplo', sh: 'João', g: 'm', pl: 'Lugar, Freguesia, Viseu', b: '1850-03-02', ofi: ['sapateiro (1880)'], res: 'Lugar (1880)', d: '1920-01-05', ob: 'Morreu de pneumonia.', note: 'Nota do [[ma|João]].', src: [['Batismo — digitarq', 'https://digitarq.arquivos.pt/x']] },
    { id: 'ma', r: 0, x: 1, s: 'p', rel: 'Bisavó', n: 'Maria Exemplo', sh: 'Maria', g: 'f', alc: 'a Ruiva' },
    { id: 'ana', r: 1, x: 0, s: 'p', rel: 'Avó', n: 'Ana Exemplo', sh: 'Ana', pl: 'Coimbra', b: '1960-05-01' },
    { id: 'rui', r: -1, x: 0, s: 'p', rel: 'Trisavô', n: 'Rui Antigo', sh: 'Rui', src: [['Casamento — FamilySearch', 'https://www.familysearch.org/ark:/61903/1:1:ABC']] },
  ],
  couples: [['jo', 'ma', ['ana']], ['rui', 'x', ['jo']]],
  cas: { 'jo|ma': '1875-06-10' },
  casn: { 'jo|ma': 'Na igreja da freguesia.' },
};
const ix = indice(tree);
const by = id => tree.people.find(p => p.id === id);

test('a biografia junta nascimento, pais, casamento, filhos, ofício e óbito', () => {
  const b = biografia(by('jo'), ix);
  assert.match(b, /nasceu a 2 de março de 1850 em Lugar, Freguesia, Viseu/);
  assert.match(b, /filho de Rui Antigo/);
  assert.match(b, /Casou com Maria Exemplo a 10 de junho de 1875 \(na igreja da freguesia\)\. Filho na árvore: Ana\./);
  assert.match(b, /Ofício: sapateiro \(1880\)/);
  assert.match(b, /Morreu a 5 de janeiro de 1920\. Morreu de pneumonia\./);
  assert.match(biografia(by('ma'), ix), /conhecida por "a Ruiva"/);
  assert.match(biografia(by('ana'), ix), /filha de João Exemplo e Maria Exemplo/, 'género pela relação, sem `g`');
});

test('as lacunas dependem da época e do distrito', () => {
  assert.deepEqual(lacunas(by('jo'), ix).falta, ['história (alcunha, curiosidade, notícia)']);
  const ana = lacunas(by('ana'), ix);
  assert.ok(ana.vivo);
  assert.ok(!ana.falta.includes('ofício') && !ana.falta.includes('óbito'), 'vivos: sem ofício nem óbito');
  const rui = lacunas(by('rui'), ix);
  assert.equal(anoNasc(by('rui')).ano, 1800);
  assert.ok(rui.falta.includes('nascimento') && rui.falta.includes('óbito') && rui.falta.includes('assento lido na imagem'));
  assert.ok(rui.fontes.some(f => /batismo paroquial/.test(f)));
});

test('o documento usa a biografia da ficha (bio) e marca os rascunhos', () => {
  const t2 = { ...tree, people: tree.people.map(p => (p.id === 'ma' ? { ...p, bio: 'Maria era filha de gente da terra e casou com o [[jo|João]].' } : p)) };
  const doc = docBiografias(t2);
  assert.match(doc, /\(`ma`\)\n\nMaria era filha de gente da terra e casou com o João\.\n/);
  assert.match(doc, /\(`jo`\)\n\n.*_\(rascunho\)_\n/);
});

test('os documentos geram-se para a árvore toda sem nomes por resolver', () => {
  const b = docBiografias(TREE), l = docLacunas(TREE);
  for (const p of TREE.people) assert.ok(b.includes(`(\`${p.id}\`)`), `falta ${p.id} nas biografias`);
  assert.ok(!/\[\[/.test(b), 'ligações [[id|texto]] por limpar');
  assert.ok(!/undefined|NaN/.test(b + l));
  assert.match(l, /## Resumo por geração/);
  assert.match(l, /## Biografias a rever/);
});

test('biosARever: a biografia que deixou de bater com a ficha', () => {
  const com = (id, extra) => ({ ...tree, people: tree.people.map(p => (p.id === id ? { ...p, ...extra } : p)) });
  const motivos = (t, id) => (biosARever(t).find(x => x.p.id === id) || { motivos: [] }).motivos.join(' | ');
  const boa = 'João nasceu a 2 de março de 1850 em Viseu, filho do [[rui|Rui Antigo]]. Casou com a [[ma|Ruiva]] em 1875. Morreu a 5 de janeiro de 1920.';
  const outras = { ma: 'Maria casou com o [[jo|João]] em 1875.', ana: 'Ana nasceu em 1960, filha do [[jo|João]].', rui: 'Rui foi pai do [[jo|João Exemplo]].' };
  const todas = t => ({ ...t, people: t.people.map(p => ({ bio: outras[p.id], ...p })) });
  assert.deepEqual(biosARever(todas(com('jo', { bio: boa }))), [], 'biografia em dia (a alcunha também serve de nome)');
  assert.match(motivos(tree, 'jo'), /não tem biografia/);
  assert.equal(biosARever({ ...tree, people: [{ id: 'z', r: 0, x: 9, s: 'p', rel: 'Bisavô' }] }).length, 0, 'ficha sem nome não precisa de biografia');
  assert.match(motivos(com('jo', { bio: boa, d: '1921-01-05' }), 'jo'), /o ano do óbito \(1921\) não aparece/);
  assert.match(motivos(com('jo', { bio: boa, b: '1850-03-12' }), 'jo'), /nasceu a 2 de março de 1850, a ficha diz 12 de março de 1850/);
  assert.match(motivos(com('jo', { bio: boa, d: '1920-02-05' }), 'jo'), /morreu a 5 de janeiro de 1920, a ficha diz 5 de fevereiro de 1920/);
  assert.match(motivos({ ...com('jo', { bio: boa }), cas: { 'jo|ma': '1876-06-10' } }, 'jo'), /o ano do casamento com Maria Exemplo \(1876\)/);
  assert.match(motivos(com('jo', { bio: boa.replace('Rui Antigo', 'Manuel Velho') }), 'jo'), /chama "Manuel Velho" a Rui Antigo/);
  assert.match(motivos(com('jo', { bio: boa.replace('[[rui|', '[[nada|') }), 'jo'), /ficha que não existe \(nada\)/);
  assert.match(motivos(com('jo', { bio: boa, note: 'Ligação por confirmar.' }), 'jo'), /não leva a dúvida/);
  assert.equal(motivos(com('jo', { bio: boa + ' A ligação aos pais está por confirmar.', note: 'Ligação por confirmar.' }), 'jo'), '');
  assert.match(docLacunas(com('jo', { bio: boa, d: '1921-01-05' })), /## Biografias a rever\n\n[^]*\*\*João Exemplo\*\* \(`jo`\): o ano do óbito/);
});

test('perguntas à família: vivos só nascimento e casamento, menores só o ano, falecidos a vida toda', () => {
  const agora = new Date().getFullYear();
  const t = {
    people: [
      { id: 'avo', r: 0, x: 0, s: 'p', rel: 'Avô', n: 'Zé Exemplo', g: 'm', b: `${agora - 110}-01-01`, d: `${agora - 30}-01-01`, pl: 'Viseu', look: ['Registo por pedir. Perguntar à família se o Zé esteve em França. Outra pista.'] },
      { id: 'avoa', r: 0, x: 1, s: 'p', rel: 'Avó', n: 'Rosa Exemplo', g: 'f', b: `${agora - 80}-01-01`, pl: 'Viseu' },
      { id: 'pai', r: 1, x: 0, s: 'p', rel: 'Pai', n: 'Rui Exemplo', g: 'm' },
      { id: 'mae', r: 1, x: 1, s: 'p', rel: 'Mãe', n: 'Ana Exemplo', g: 'f', b: `${agora - 40}-05-01`, pl: 'Coimbra' },
      { id: 'fi', r: 2, x: 0, s: 'p', rel: 'Filho', n: 'Tó', g: 'm' },
      { id: 'ant', r: -3, x: 0, s: 'p', rel: 'Hexavô', n: 'Antigo Exemplo', g: 'm', b: '1700-01-01' },
    ],
    couples: [['avo', 'avoa', ['pai']], ['pai', 'mae', ['fi']]],
    cas: { 'avo|avoa': `${agora - 55}-06-10` },
  };
  const i2 = indice(t), q = id => perguntas(t.people.find(p => p.id === id), i2);
  assert.deepEqual(q('avo'), ['Em que terra viveu e que ofício tinha?', 'Tinha alcunha? Que histórias se contam dele? Há fotografias?', 'O Zé esteve em França?']);
  assert.deepEqual(q('avoa'), ['Ainda é viva? Se já morreu, quando e onde?']);
  assert.deepEqual(q('pai'), ['Quando e em que terra nasceu?', 'Quando e onde casou com Ana Exemplo?']);
  assert.deepEqual(q('mae'), ['Quando e onde casou com Rui Exemplo?']);
  const feitos = new Set();
  perguntas(t.people[2], i2, undefined, feitos);
  assert.deepEqual(perguntas(t.people[3], i2, undefined, feitos), [], 'o casamento pergunta-se uma vez por casal');
  const semNome = { ...t, people: t.people.map(p => (p.id === 'mae' ? { id: 'mae', r: 1, x: 1, s: 'p', rel: 'Mãe' } : p)) };
  assert.deepEqual(perguntas(semNome.people[2], indice(semNome)), ['Quando e em que terra nasceu?', 'Quando e onde casou?'], 'cônjuge ainda sem nome');
  assert.deepEqual(q('fi'), ['Em que ano nasceu?'], 'menor (idade estimada pela geração): só o ano');
  assert.deepEqual(q('ant'), [], 'de quem a família já não se lembra não se pergunta nada');
  const doc = docPerguntas(t);
  assert.match(doc, /# Perguntas para a família/);
  assert.match(doc, /4 pessoas, 7 perguntas/);
  assert.equal(doc.match(/^## Ramo de /gm).length, 1, 'um ramo só: o casal mais antigo com os descendentes e quem casou com eles');
  assert.match(doc, /## Ramo de Zé Exemplo e Rosa Exemplo/);
  assert.match(doc, /- \*\*Zé Exemplo\*\* — Avô, já falecido\n {2}- Em que terra viveu/);
  assert.ok(!doc.includes('Antigo Exemplo') && !/undefined|NaN|\[\[/.test(doc));
  assert.ok(!/morada|telefone|profiss|email/i.test(doc.split('\n').slice(6).join('\n')), 'nunca pergunta por dados privados de vivos');
});

test('as perguntas à família geram-se para a árvore toda', () => {
  const doc = docPerguntas(TREE);
  assert.ok(!/undefined|NaN|\[\[/.test(doc));
  assert.match(doc, /^## Ramo de /m);
});
