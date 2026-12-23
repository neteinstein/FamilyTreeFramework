// Motor de probabilidade de pesquisa (scripts/probabilidade.mjs), com uma família de exemplo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distincao, probabilidades, ordenar, afericao, docPrioridades, jaPesquisado, FONTES } from '../scripts/probabilidade.mjs';
import { indice } from '../scripts/biografias.mjs';
import { TREE } from './helpers.mjs';

const ANO = new Date().getFullYear();
const hoje = new Date().toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
const tree = {
  people: [
    { id: 'ana', r: 2, x: 0, s: 'p', rel: 'Tu', n: 'Ana Exemplo Zagalo Zambujo', sh: 'Ana', g: 'f', pl: 'Coimbra', b: '1980-05-01' },
    { id: 'rui', r: 2, x: 1, s: 'p', rel: 'Marido', n: 'Rui Santos', sh: 'Rui', g: 'm', b: '1979-01-01' },
    { id: 'eva', r: 2, x: 3, s: 'p', rel: 'Irmã', n: 'Eva Exemplo Zagalo Zambujo', sh: 'Eva', g: 'f', pl: 'Coimbra', b: '1982-05-01', look: [`Pesquisa na web pelo nome completo (${hoje}): sem notícias nem referências que se possam atribuir com segurança.`] },
    { id: 'tito', r: 3, x: 0, s: 'p', rel: 'Filho', n: 'Tito Zagalo Santos', sh: 'Tito', g: 'm', b: `${ANO - 9}-02-03` },
    { id: 'lia', r: 3, x: 2, s: 'p', rel: 'Sobrinha', n: 'Lia Zagalo Zambujo', sh: 'Lia', g: 'f' },
    { id: 'avo', r: 0, x: 0, s: 'p', rel: 'Avó', n: 'Rosa Exemplo Zagalo', sh: 'Rosa', g: 'f', pl: 'Lugar, Freguesia, Viseu', b: '1930-03-02', d: '2019-04-05', res: 'Lugar, Freguesia, Viseu' },
    { id: 'biso', r: -1, x: 0, s: 'p', rel: 'Bisavô', n: 'Zeferino Exemplo Zagalo', sh: 'Zeferino', g: 'm', pl: 'Lugar, Freguesia, Viseu', b: '1890-03-02', note: 'Foi para o Brasil em 1912.', ofi: ['alferes de infantaria (1917)'] },
    { id: 'bebe', r: 1, x: 4, s: 'p', rel: 'Tio', n: 'Zacarias Exemplo Zagalo', sh: 'Zacarias', g: 'm', b: '1955-01-01', d: '1955-06-01' },
    { id: 'so', r: 1, x: 6, s: 'p', rel: 'Tia', n: 'Beth', sh: 'Beth', g: 'f' },
  ],
  couples: [['ana', 'rui', ['tito']], ['eva', null, ['lia']], ['biso', null, ['avo']]],
  cas: {}, casn: {},
};
const ix = indice(tree);
const P = id => probabilidades(tree.people.find(p => p.id === id), ix);

test('o nome distingue mais quando é completo e tem apelidos raros', () => {
  assert.equal(distincao('Rui Santos'), 0);
  assert.equal(distincao('Beth'), 0);
  assert.ok(distincao('Ana Exemplo Zagalo Zambujo') > 0.7);
  assert.ok(distincao('Maria de Jesus') < distincao('Maria de Jesus Zagalo'));
});

test('adulto recente com nome distinto fica à frente; nome comum quase não conta', () => {
  assert.ok(P('ana').total > 0.4, `ana: ${P('ana').total}`);
  assert.ok(P('rui').total < 0.1, `rui: ${P('rui').total}`);
  assert.equal(P('ana').fontes[0].id, 'web');
  assert.match(P('ana').fontes[0].pesquisa[0], /"Ana Exemplo Zagalo Zambujo" Coimbra/);
});

test('uma pesquisa registada sem resultado baixa a probabilidade', () => {
  assert.ok(jaPesquisado(tree.people[2]) instanceof Date);
  assert.ok(P('eva').total < P('ana').total / 3, `eva ${P('eva').total} / ana ${P('ana').total}`);
});

test('menores e quem pode ser menor ficam de fora; quem morreu em criança não tem pesquisa na web', () => {
  assert.equal(P('tito').total, 0);
  assert.match(P('tito').fora, /^menor/);
  assert.match(P('lia').fora, /^idade por saber/);
  assert.ok(!P('bebe').fontes.some(f => f.id === 'web'));
  assert.equal(P('so').total, 0, 'só com o nome próprio não se pesquisa');
});

test('cada fonte responde aos seus sinais: necrologia, emigração e carreira militar', () => {
  assert.equal(P('avo').fontes[0].id, 'necro');
  const b = P('biso').fontes.map(f => f.id);
  assert.ok(b.includes('passaportes') && b.includes('militar'), b.join());
  assert.match(P('biso').fontes.find(f => f.id === 'passaportes').porque, /emigração/);
  for (const f of FONTES) assert.ok(f.acesso > 0 && f.acesso <= 1, f.id);
});

test('a ordem vai da probabilidade mais alta para a mais baixa e o documento gera-se para a árvore toda', () => {
  const o = ordenar(tree);
  for (let i = 1; i < o.length; i++) assert.ok(o[i - 1].total >= o[i].total);
  for (const x of ordenar(TREE)) assert.ok(x.total >= 0 && x.total <= 1 && !Number.isNaN(x.total), x.p.id);
  const doc = docPrioridades(TREE), af = afericao(TREE);
  assert.match(doc, /## Aferição/);
  assert.ok(!/undefined|NaN|\[\[/.test(doc));
  assert.ok(af.brier >= 0 && af.brier <= 1);
  // Nenhum menor aparece na lista.
  for (const p of TREE.people) if (p.b && ANO - +p.b.slice(0, 4) < 18) assert.ok(!doc.includes(`(\`${p.id}\``), `menor na lista: ${p.id}`);
});
