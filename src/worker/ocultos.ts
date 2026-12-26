// Ramos ocultos: quem uma pessoa não pode ver. É o Worker que os tira de tudo o que lhe manda.
import treeData from '../data/tree.json';
import { CENTRO } from './config';
import { personOf } from './perms';
import type { Perms, Tree } from './types';

const { people, couples, sibl } = treeData as unknown as Tree;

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

/** A família direta de uma pessoa: ela, os ascendentes, os descendentes, os irmãos (e meios-irmãos) e os descendentes deles,
 *  com os cônjuges de quem desce. Ficam de fora os tios, os primos e a família dos cônjuges. */
export function familiaDireta(id: string): Set<string> {
  const S = new Set<string>([id]), q = [id];
  while (q.length) {
    const x = q.pop()!;
    for (const [a, b, kids] of couples) if (kids.includes(x)) for (const y of [a, b]) if (y && !S.has(y)) { S.add(y); q.push(y); }
  }
  const pais = new Set(couples.filter(c => c[2].includes(id)).flatMap(c => [c[0], c[1]]).filter(Boolean));
  const irmaos = [...couples.filter(([a, b]) => pais.has(a) || pais.has(b)).flatMap(c => c[2]), ...sibl.filter(l => l.includes(id)).flat()];
  for (const x of new Set([id, ...irmaos])) for (const y of ramoDe(x)) S.add(y);
  return S;
}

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

/** Todas as pessoas ocultas a este email: sem a permissão `tudo`, quem não é da família direta; e sempre os ramos escolhidos e quem só se liga à árvore por eles
 *  (os pais de um cônjuge, por exemplo). Um email sem pessoa na árvore não tem família: sem `tudo`, só vê o casal central. */
export function ocultosDe(pm: Perms, email: string): Set<string> {
  const H = new Set<string>();
  if (pm.admin) return H;
  const eu = personOf(email);
  if (!pm.tudo) {
    const V = eu ? familiaDireta(eu) : new Set(CENTRO);
    for (const p of people) if (!V.has(p.id)) H.add(p.id);
  }
  const R = new Set(pm.ocultar.flatMap(r => [...ramoDe(r)]));
  // Os ramos escolhidos nunca levam a própria pessoa nem o casal central, mesmo que a árvore tenha mudado desde então.
  for (const x of protegidos(email)) R.delete(x);
  for (const x of R) H.add(x);
  if (!H.size) return H;
  const P = eu ? [eu] : CENTRO, com = alcance(P, H);
  for (const x of alcance(P, new Set())) if (!com.has(x)) H.add(x);
  return H;
}
