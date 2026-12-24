// O que sai para uma árvore ligada (retrato) e a limpeza do que chega de lá (limpa).
import { FALECIDOS } from './config';
import { TREE } from './page';
import type { Edits, Person, Tree } from './types';

/** O que cada lado escolhe partilhar. `vivos`: 'fora' (só falecidos) ou 'nomes' (também o nome e o ano dos adultos vivos). `parte`: tudo ou só um lado. */
export interface Opcoes { vivos: 'fora' | 'nomes'; parte: '' | 'p' | 'm' }
export const opcoes = (b: Record<string, unknown>): Opcoes => ({ vivos: b.vivos === 'nomes' ? 'nomes' : 'fora', parte: b.parte === 'p' || b.parte === 'm' ? b.parte : '' });

export type Ficha = Record<string, unknown> & { id: string; r: number; x: number; s: string; n?: string; g?: string; b?: string; d?: string };
/** Uma árvore como viaja entre instalações: só os campos de CAMPOS, sem textos livres. */
export interface Arvore { v: 1; titulo: string; raiz: string; people: Ficha[]; couples: Tree['couples']; sibl: Tree['sibl']; cas: Record<string, string> }

const VIDA = 110, PAIMIN = 12, ADULTO = 18;
const ano = (v: unknown) => { const y = String(v ?? '').match(/\d{4}/g); return y ? Math.max(...y.map(Number)) : 0; };

/** As fichas com as alterações feitas no site. */
export function vista(edits: Edits): Person[] {
  return TREE.people.map(p => {
    const e = edits[p.id];
    if (!e) return p;
    const o = { ...p } as Record<string, unknown>;
    for (const k in e) if (k[0] !== '_' && k !== 'pf') { if (e[k] === '' || e[k] == null) delete o[k]; else o[k] = e[k]; }
    return o as Person;
  });
}

/** Quem se pode dar como falecido. Mesma regra de faleceu() na página: na dúvida, a pessoa está viva. */
export function falecidos(people: Person[]): Set<string> {
  const by = new Map(people.map(p => [p.id, p as Record<string, unknown>]));
  const filhos = new Map<string, string[]>(), cas = new Map<string, number[]>();
  for (const [a, b, k] of TREE.couples) for (const x of [a, b]) if (x) filhos.set(x, [...(filhos.get(x) || []), ...k]);
  for (const [k, t] of Object.entries(TREE.cas)) for (const x of k.split('|')) cas.set(x, [...(cas.get(x) || []), ano(t)]);
  const nasceuAte = (id: string, seen: Set<string>): number => {
    const p = by.get(id);
    if (!p || seen.has(id)) return Infinity;
    const s = new Set(seen).add(id), own = [p.b, p.bap, p.cg, p.ca, p.cy].map(ano).find(Boolean);
    return own || Math.min(Infinity, ...(cas.get(id) || []).map(y => y - PAIMIN), ...(filhos.get(id) || []).map(k => nasceuAte(k, s) - PAIMIN));
  };
  const lim = new Date().getFullYear() - VIDA;
  return new Set(people.filter(p => { const q = p as Record<string, unknown>; return q.d || q.dl || FALECIDOS.includes(p.id) || nasceuAte(p.id, new Set()) <= lim; }).map(p => p.id));
}

/** Adulto sem dúvida: nasceu há mais de 18 anos ou tem filhos. Os menores nunca saem. */
const adulto = (p: Record<string, unknown>) => {
  const y = ano(p.b) || ano(p.cy);
  return y ? new Date().getFullYear() - y > ADULTO : TREE.couples.some(([a, b, k]) => k.length && (a === p.id || b === p.id));
};
const semPar = (t: unknown) => String(t).replace(/\s*\([^)]*\)/g, '').trim();

/** Códigos em vez dos ids, que são muitas vezes o nome da pessoa. São sempre os mesmos dentro de uma ligação (`sal`). */
async function codigos(ids: string[], sal: string): Promise<Map<string, string>> {
  const enc = new TextEncoder();
  return new Map(await Promise.all(ids.map(async id => {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(sal + '|' + id)));
    return [id, [...h.slice(0, 7)].map(x => x.toString(16).padStart(2, '0')).join('')] as [string, string];
  })));
}

/** O que se partilha com uma árvore ligada. Dos falecidos, os campos de pubP() da página. Os vivos ficam de fora, salvo quem
 *  liga dois ramos: esse vai como "Nome reservado", sem nome nem datas, para a árvore não se partir. */
export async function retrato(edits: Edits, op: Opcoes, sal: string, titulo: string): Promise<Arvore> {
  const all = vista(edits).filter(p => !op.parte || (p.s as string) === op.parte), morto = falecidos(vista(edits));
  const fichas = new Map<string, Ficha>();
  for (const p of all) {
    const q = p as Record<string, unknown>, o: Ficha = { id: p.id, r: p.r, x: p.x, s: p.s, g: p.g as string };
    if (morto.has(p.id) && q.n) {
      for (const k of ['alc', 'ofi', 'res', 'bap', 'bapl', 'b', 'pl', 'cy', 'ca', 'd', 'dl']) if (q[k]) o[k] = q[k];
      o.n = semPar(q.n);
      o.sh = semPar(q.sh || q.n);
    } else if (!morto.has(p.id) && op.vivos === 'nomes' && q.n && adulto(q)) {
      o.n = semPar(q.n);
      o.sh = semPar(q.sh || q.n);
      const y = ano(q.b) || ano(q.cy);
      if (y) o.cy = String(y);
      o.vivo = true;
    } else { o.ph = morto.has(p.id) ? 'Por identificar' : 'Nome reservado'; }
    fichas.set(p.id, o);
  }
  // Tira os que vão sem nome e não ligam nada: quem tem menos de duas ligações, até não sobrar nenhum.
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const [id, f] of fichas) {
      if (f.n) continue;
      let l = 0;
      for (const [a, b, k] of TREE.couples) {
        const casal = [a, b].filter((x): x is string => !!x && fichas.has(x));
        if (k.includes(id) && casal.length) l++;
        if (casal.includes(id) && (casal.length > 1 || k.some(x => fichas.has(x)))) l++;
      }
      for (const [a, b] of TREE.sibl) if ((a === id && fichas.has(b)) || (b === id && fichas.has(a))) l++;
      if (l < 2) { fichas.delete(id); mudou = true; }
    }
  }
  const cod = await codigos([...fichas.keys()], sal), c = (x: string | null) => (x && cod.get(x)) || null;
  const nomeados = [...fichas.values()].filter(f => f.n), raiz = nomeados.sort((a, b) => b.r - a.r || Math.abs(a.x) - Math.abs(b.x))[0];
  return {
    v: 1, titulo, raiz: raiz ? cod.get(raiz.id)! : '',
    people: [...fichas.values()].map(f => ({ ...f, id: cod.get(f.id)! })).sort((a, b) => a.r - b.r || a.x - b.x),
    couples: TREE.couples.map(([a, b, k]) => [c(a), c(b), k.map(c).filter(Boolean)] as Tree['couples'][number]).filter(([a, b, k]) => (a || b) && (k.length || (a && b))),
    sibl: TREE.sibl.filter(([a, b]) => cod.has(a) && cod.has(b)).map(([a, b]) => [cod.get(a)!, cod.get(b)!]),
    cas: Object.fromEntries(Object.entries(TREE.cas).filter(([k]) => k.split('|').every(x => cod.has(x) && morto.has(x))).map(([k, t]) => [k.split('|').map(x => cod.get(x)).join('|'), t])),
  };
}

// ---- O que chega ---------------------------------------------------------

/** Prefixo dos ids da outra árvore, para nunca coincidirem com os desta. */
const PRE = 'z_';
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const TEXTOS: Record<string, number> = { n: 120, sh: 60, alc: 120, res: 200, bapl: 200, pl: 200, cy: 20, ca: 60, dl: 200, ph: 40 };
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Só deixa passar o formato conhecido: nada do que vem da outra árvore é de confiança. null se não for uma árvore. */
export function limpa(raw: unknown): Arvore | null {
  const t = raw as Record<string, unknown> | null;
  if (!t || typeof t !== 'object' || t.v !== 1 || !Array.isArray(t.people) || t.people.length > 5000) return null;
  const id = (v: unknown) => (typeof v === 'string' && /^[a-z0-9_]{1,20}$/.test(v) ? PRE + v : '');
  const by = new Map<string, Ficha>();
  for (const p of t.people as Record<string, unknown>[]) {
    if (!p || typeof p !== 'object') return null;
    const i = id(p.id);
    if (!i || by.has(i) || !Number.isInteger(p.r) || Math.abs(p.r as number) > 60 || !Number.isFinite(p.x) || Math.abs(p.x as number) > 1e5) return null;
    const o: Ficha = { id: i, r: p.r as number, x: p.x as number, s: p.s === 'm' || p.s === 'k' ? p.s : 'p', g: p.g === 'f' ? 'f' : 'm' };
    for (const k in TEXTOS) { const v = str(p[k], TEXTOS[k]); if (v) o[k] = v; }
    for (const k of ['b', 'd', 'bap']) if (typeof p[k] === 'string' && DATA.test(p[k] as string)) o[k] = p[k];
    const of = lista(p.ofi).slice(0, 20).map(x => str(x, 120)).filter(Boolean);
    if (of.length) o.ofi = of;
    if (o.n) o.sh = o.sh || o.n; else o.ph = o.ph || 'Por identificar';
    if (p.vivo === true) o.vivo = true;
    by.set(i, o);
  }
  if (![...by.values()].some(p => p.n)) return null;
  const ex = (v: unknown) => { const i = id(v); return by.has(i) ? i : null; };
  const couples = lista(t.couples).slice(0, 5000).map(c => { const [a, b, k] = lista(c); return [ex(a), ex(b), [...new Set(lista(k).map(ex).filter(Boolean))]] as Tree['couples'][number]; })
    // Um filho fica sempre abaixo dos pais: sem isto, uma árvore com ciclos prendia a página.
    .map(([a, b, k]) => [a, b === a ? null : b, k.filter(x => [a, b].every(y => !y || by.get(y)!.r < by.get(x)!.r))] as Tree['couples'][number])
    .filter(([a, b, k]) => (a || b) && (k.length || (a && b)));
  const raiz = ex(t.raiz), cas: Record<string, string> = {};
  if (t.cas && typeof t.cas === 'object') for (const [k, v] of Object.entries(t.cas).slice(0, 5000)) { const [a, b] = k.split('|').map(ex); if (a && b && typeof v === 'string' && DATA.test(v)) cas[a + '|' + b] = v; }
  return {
    v: 1, titulo: str(t.titulo, 120) || 'Árvore ligada',
    raiz: raiz && by.get(raiz)!.n ? raiz : [...by.values()].find(p => p.n)!.id,
    people: [...by.values()], couples,
    sibl: lista(t.sibl).slice(0, 2000).map(s => lista(s).slice(0, 2).map(ex)).filter((s): s is [string, string] => s.length === 2 && !!s[0] && !!s[1] && s[0] !== s[1]),
    cas,
  };
}
