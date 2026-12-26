// A árvore como prenda: um ficheiro HTML que abre sem internet nem login, a partir de alguém nascido até 1910.
import { falecidos, vista } from './fora';
import { ramoDe } from './ocultos';
import { exists, renderShared, TREE } from './page';
import type { Edits } from './types';

/** Só se pode começar em quem nasceu até este ano (a página tem a mesma regra, em ateLim). */
export const LIMITE = 1910;
const ano = (v: unknown) => Number((String(v ?? '').match(/\d{4}/) || [0])[0]);

/** Quem nasceu até LIMITE: pelo ano que se sabe ou, sem ele, por ter casado até 18 anos depois ou ter um filho nessas condições. */
export function antigos(edits: Edits): Set<string> {
  const S = new Set<string>(), sabe = new Map<string, number>();
  for (const p of vista(edits)) {
    const q = p as Record<string, unknown>, y = ano(q.b) || ano(q.bap) || ano(q.cy) || ano(q.ca);
    if (y) sabe.set(p.id, y);
    if (y && y <= LIMITE) S.add(p.id);
  }
  for (const [k, t] of Object.entries(TREE.cas)) if (ano(t) && ano(t) <= LIMITE + 18) for (const x of k.split('|')) if (!sabe.has(x)) S.add(x);
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const [a, b, kids] of TREE.couples) if (kids.some(k => S.has(k))) for (const x of [a, b]) if (x && !sabe.has(x) && !S.has(x)) { S.add(x); mudou = true; }
  }
  return S;
}

export const PARTES = ['cima', 'baixo', 'tudo'] as const;
export type Parte = (typeof PARTES)[number];

/** Quem vai no ficheiro, a começar pela pessoa escolhida. Os vivos nunca vão: um ficheiro não se pode revogar. */
export function quemVai(edits: Edits, id: string, parte: Parte, oc: Set<string>): string[] {
  const S = new Set([id]);
  if (parte !== 'baixo') {
    const q = [id];
    while (q.length) { const x = q.pop()!; for (const [a, b, kids] of TREE.couples) if (kids.includes(x)) for (const y of [a, b]) if (y && !S.has(y)) { S.add(y); q.push(y); } }
  }
  if (parte !== 'cima') for (const x of ramoDe(id)) S.add(x);
  const morto = falecidos(vista(edits));
  return [...S].filter(x => x === id || (exists(x) && morto.has(x) && !oc.has(x)));
}

/** Uma fotografia do KV dentro da própria página (data:). */
async function dataUri(kv: KVNamespace, id: string): Promise<string | null> {
  const r = await kv.getWithMetadata<{ t?: string }>('foto:' + id, 'arrayBuffer');
  if (!r?.value) return null;
  const b = new Uint8Array(r.value);
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return 'data:' + (r.metadata?.t || 'image/jpeg') + ';base64,' + btoa(s);
}

/** O ficheiro. */
export async function prenda(kv: KVNamespace, edits: Edits, ids: string[]): Promise<{ nome: string; html: string }> {
  const p = vista(edits).find(x => x.id === ids[0]) as Record<string, unknown>, fotos: Record<string, string> = {}, minhas: Edits = {};
  for (const id of ids) if (edits[id]) {
    minhas[id] = { ...edits[id] };
    const f = edits[id].foto ? await dataUri(kv, id) : null;
    if (f) fotos[id] = f; else delete minhas[id].foto;
  }
  const quem = String(p.sh || p.n);
  return {
    nome: 'arvore-' + (quem.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || p.id) + '.html',
    html: renderShared(minhas, { t: '', label: 'Árvore de ' + quem, ids, exp: null, fotos }),
  };
}
