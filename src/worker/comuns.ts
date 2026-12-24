// Pessoas que podem ser a mesma em duas árvores. Nunca junta nem altera fichas: só aponta, com as razões.
import type { Tree } from './types';

type P = { id: string; n?: unknown; b?: unknown; bap?: unknown; cy?: unknown; ca?: unknown; d?: unknown; pl?: unknown; dl?: unknown; g?: unknown };
export interface Lado { people: P[]; couples: Tree['couples'] }
export interface Comum { l: string; r: string; certeza: 'confirmada' | 'provavel' | 'possivel'; razoes: string[] }
/** O que o administrador já decidiu: pares [nossa, deles]. */
export interface Decisoes { sim: [string, string][]; nao: [string, string][] }

const PART = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'd']);
/** Nome em palavras comparáveis: sem acentos nem partículas e com as grafias antigas à moderna (Thereza, Manoel, Queiroz, Ignácio…). */
export function palavras(n: unknown): string[] {
  return String(n ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[^a-z]+/)
    .filter(w => w && !PART.has(w))
    .map(w => w.replace(/ph/g, 'f').replace(/th/g, 't').replace(/y/g, 'i').replace(/gn(?=[aeiou])/g, 'n').replace(/([b-df-hj-np-tv-z])\1/g, '$1').replace(/^manoel/, 'manuel').replace(/z/g, 's').replace(/^emidio|^emigdio/, 'emidio'));
}
/** 0: nomes diferentes; 2: um é o outro abreviado; 3 ou 4: iguais (4 com três palavras ou mais). */
function nome(a: string[], b: string[]): number {
  if (a.length < 2 || b.length < 2 || a[0] !== b[0]) return 0;
  if (a.join(' ') === b.join(' ')) return a.length > 2 ? 4 : 3;
  const [c, l] = a.length <= b.length ? [a, b] : [b, a];
  return c.every(w => l.includes(w)) ? 2 : 0;
}
const ano = (v: unknown) => Number((String(v ?? '').match(/\d{4}/) || [0])[0]);
const terra = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[,;]/).map(x => x.trim()).filter(Boolean);

function indice(t: Lado) {
  const w = new Map(t.people.map(p => [p.id, palavras(p.n)])), pais = new Map<string, string[]>(), conj = new Map<string, string[]>(), filhos = new Map<string, string[]>();
  const add = (m: Map<string, string[]>, k: string, v: string[]) => m.set(k, [...(m.get(k) || []), ...v]);
  for (const [a, b, k] of t.couples) {
    const c = [a, b].filter((x): x is string => !!x);
    for (const f of k) add(pais, f, c);
    for (const x of c) { add(filhos, x, k); add(conj, x, c.filter(y => y !== x)); }
  }
  return { w, pais, conj, filhos };
}

export function comuns(nossa: Lado, deles: Lado, dec: Decisoes = { sim: [], nao: [] }): Comum[] {
  const A = indice(nossa), B = indice(deles), porNome = new Map<string, P[]>();
  const ids = [new Set(nossa.people.map(p => p.id)), new Set(deles.people.map(p => p.id))];
  for (const p of deles.people) { const k = B.w.get(p.id)![0]; if (k) porNome.set(k, [...(porNome.get(k) || []), p]); }
  /** Quantos nomes de uma lista têm par na outra. */
  const iguais = (x: string[] = [], y: string[] = []) => { const r = new Set(y); let n = 0; for (const a of x) for (const b of r) if (nome(A.w.get(a) || [], B.w.get(b) || [])) { n++; r.delete(b); break; } return n; };
  const nao = new Set(dec.nao.map(x => x.join('|'))), cand: { l: string; r: string; pt: number; prova: boolean; razoes: string[] }[] = [];
  for (const p of nossa.people) for (const q of porNome.get(A.w.get(p.id)![0]) || []) {
    let pt = nome(A.w.get(p.id)!, B.w.get(q.id)!);
    if (!pt || nao.has(p.id + '|' + q.id)) continue;
    const razoes = [pt > 2 ? 'mesmo nome' : 'nome parecido'];
    let prova = false;
    const soma = (n: number, r: string, forte = false) => { pt += n; razoes.push(r); if (forte) prova = true; };
    let conflito = false;
    for (const [k, t] of [['b', 'nascimento'], ['d', 'óbito']] as const) {
      const x = p[k], y = q[k], ax = ano(x) || (k === 'b' ? ano(p.bap) || ano(p.cy) || ano(p.ca) : 0), ay = ano(y) || (k === 'b' ? ano(q.bap) || ano(q.cy) || ano(q.ca) : 0);
      if (x && x === y) soma(5, 'mesma data de ' + t, true);
      else if (ax && ay) { const dif = Math.abs(ax - ay); if (dif === 0) soma(2, 'mesmo ano de ' + t); else if (dif > ((x && y) ? 2 : 6)) conflito = true; }
    }
    if (conflito) continue;
    const pp = A.pais.get(p.id) || [], qp = B.pais.get(q.id) || [], np = iguais(pp, qp);
    if (np === 2) soma(6, 'mesmos pais', true); else if (np === 1) soma(2, 'um dos pais com o mesmo nome');
    else if ([pp, qp].every((l, i) => l.filter(x => (i ? B : A).w.get(x)!.length > 1).length === 2)) pt -= 5;
    if (iguais(A.conj.get(p.id), B.conj.get(q.id))) soma(3, 'mesmo cônjuge', true);
    const nf = iguais(A.filhos.get(p.id), B.filhos.get(q.id));
    if (nf) soma(Math.min(4, nf * 2), nf === 1 ? 'um filho com o mesmo nome' : nf + ' filhos com o mesmo nome', nf > 1);
    const tp = terra(p.pl), tq = terra(q.pl);
    if (tp.some(x => tq.includes(x))) soma(1, 'mesma terra');
    if (pt >= 5) cand.push({ l: p.id, r: q.id, pt, prova, razoes });
  }
  cand.sort((a, b) => b.pt - a.pt);
  const out: Comum[] = [], usados = [new Set<string>(), new Set<string>()];
  const usa = (l: string, r: string) => { usados[0].add(l); usados[1].add(r); };
  for (const [l, r] of dec.sim) if (ids[0].has(l) && ids[1].has(r)) { out.push({ l, r, certeza: 'confirmada', razoes: ['confirmada pelo administrador'] }); usa(l, r); }
  for (const c of cand) {
    if (usados[0].has(c.l) || usados[1].has(c.r)) continue;
    // Com um homónimo quase tão parecido, não se escolhe com certeza.
    const rival = cand.some(o => o !== c && (o.l === c.l) !== (o.r === c.r) && o.pt >= c.pt - 1 && !usados[0].has(o.l) && !usados[1].has(o.r));
    out.push({ l: c.l, r: c.r, certeza: c.pt >= 8 && c.prova && !rival ? 'provavel' : 'possivel', razoes: rival ? [...c.razoes, 'há outra pessoa muito parecida'] : c.razoes });
    usa(c.l, c.r);
  }
  return out;
}
