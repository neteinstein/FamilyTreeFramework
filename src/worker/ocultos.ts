// Ramos ocultos: quem uma pessoa não pode ver. É o Worker que os tira de tudo o que lhe manda.
import treeData from '../data/tree.json';
import { CENTRO } from './config';
import { personOf } from './perms';
import type { Perms, Tree } from './types';

const { couples, sibl } = treeData as unknown as Tree;

/** Um ramo, como em branchOf() da página: a pessoa, os descendentes e os cônjuges de cada um. */
export function ramoDe(id: string): Set<string> {
  const S = new Set<string>(), seen = new Set<string>(), q = [id];
  while (q.length) {
    const x = q.pop()!;
    if (seen.has(x)) continue;
    seen.add(x);
    S.add(x);
    for (const [a, b, kids] of couples) {
      if (a !== x && b !== x) continue;
      if (a) S.add(a);
      if (b) S.add(b);
      q.push(...kids);
    }
  }
  return S;
}

/** Quem nunca se oculta a este email: a própria pessoa e o casal central. */
const protegidos = (email: string) => [personOf(email), ...CENTRO].filter(Boolean);

/** Um ramo só se pode ocultar se não levar a própria pessoa nem o casal central. */
export const podeOcultar = (email: string, id: string) => {
  const r = ramoDe(id);
  return !protegidos(email).some(x => r.has(x));
};

const viz = new Map<string, string[]>();
const liga = (a: string | null, b: string | null) => {
  if (!a || !b) return;
  for (const [x, y] of [[a, b], [b, a]]) viz.set(x, [...(viz.get(x) || []), y]);
};
for (const [a, b, kids] of couples) { liga(a, b); for (const k of kids) { liga(a, k); liga(b, k); } }
for (const [a, b] of sibl) liga(a, b);

function alcance(de: string[], sem: Set<string>) {
  const S = new Set(de), q = [...de];
  while (q.length) for (const y of viz.get(q.pop()!) || []) if (!S.has(y) && !sem.has(y)) { S.add(y); q.push(y); }
  return S;
}

/** Todas as pessoas ocultas a este email: os ramos escolhidos e quem só se liga à árvore por eles (os pais de um cônjuge, por exemplo). */
export function ocultosDe(pm: Perms, email: string): Set<string> {
  const H = new Set<string>();
  if (pm.admin || !pm.ocultar.length) return H;
  for (const r of pm.ocultar) for (const x of ramoDe(r)) H.add(x);
  const P = protegidos(email);
  for (const x of P) H.delete(x);
  const com = alcance(P, H);
  for (const x of alcance(P, new Set())) if (!com.has(x)) H.add(x);
  return H;
}
