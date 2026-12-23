// Rascunhos de biografia e lacunas (scripts/biografias.mjs), com uma família de exemplo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { biografia, lacunas, indice, docBiografias, docLacunas, anoNasc } from '../scripts/biografias.mjs';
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
});
