// Monta a página que vai para o browser a partir de dist/page.html
// (gerado por scripts/build-page.mjs) e dos dados de src/data/tree.json.
import PAGE from '../../dist/page.html';
import treeData from '../data/tree.json';
import { MARKER_RE } from './markers.js';
import type { MarkerKey } from './markers.js';
import { safe } from './http';
import { contactsFor, personOf } from './perms';
import type { Acl, Edits, Perms, Tree } from './types';

export const TREE = treeData as unknown as Tree;
const IDS = new Set(TREE.people.map(p => p.id));
/** A pessoa existe na árvore. */
export const exists = (id: unknown): id is string => typeof id === 'string' && IDS.has(id);

/** Tira `_by`/`_at` (quem editou e quando) e as profissões, que só vão em CONTACT. */
export function publicEdits(edits: Edits): Edits {
  const o: Edits = {};
  for (const id in edits) {
    const e: Edits[string] = {};
    for (const k in edits[id]) if (k[0] !== '_' && k !== 'pf') e[k] = edits[id][k];
    o[id] = e;
  }
  return o;
}

/** Só as pessoas indicadas, e só as ligações (casais, irmãos, casamentos, atalhos) entre elas. */
export function filtra(TREE: Tree, ids: Iterable<string>): Tree {
  const set = new Set(ids), keep = (x: string | null) => (x && set.has(x) ? x : null);
  return {
    config: TREE.config,
    people: TREE.people.filter(p => set.has(p.id)),
    couples: TREE.couples
      .map(([a, b, kids]) => [keep(a), keep(b), kids.filter(k => set.has(k))] as Tree['couples'][number])
      .filter(([a, b, kids]) => (a || b) && (kids.length || (a && b))),
    sibl: TREE.sibl.filter(([a, b]) => set.has(a) && set.has(b)),
    cas: Object.fromEntries(Object.entries(TREE.cas).filter(([k]) => k.split('|').every(x => set.has(x)))),
    casn: Object.fromEntries(Object.entries(TREE.casn ?? {}).filter(([k]) => k.split('|').every(x => set.has(x)))),
    jump: (TREE.jump ?? []).filter(([id]) => set.has(id)),
  };
}
export const filterTree = (ids: Iterable<string>) => filtra(TREE, ids);

/** O título de origem, quando o administrador não escolheu outro. */
export const TITULO0: string = (TREE.config?.titulo as string | undefined) || (PAGE.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
const escHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
/** Troca o título da página (<title> e o <h1> do topo) pelo que o administrador escolheu. */
export function withTitle(page: string, titulo?: string) {
  if (!titulo) return page;
  const t = escHtml(titulo);
  return page.replace(/<title>[^<]*<\/title>/, () => '<title>' + t + '</title>').replace(/<h1([^>]*)>[^<]*<\/h1>/, (_m, a: string) => '<h1' + a + '>' + t + '</h1>');
}

/** Preenche todos os marcadores numa só passagem (o que se injeta nunca é relido). */
function fill(page: string, values: Record<MarkerKey, string>) {
  return page.replace(MARKER_RE, (_m, k: MarkerKey) => values[k]);
}
const strip = (page: string, block: 'ADM' | 'PRIV') => page.replace(new RegExp(`<!--${block}-->[\\s\\S]*?<!--/${block}-->`, 'g'), '');

/** Página de quem tem login, sem as pessoas de `oc` (ramos ocultos). A página não diz que há ramos ocultos. */
export function renderMain(edits: Edits, who: string, acl: Acl, pm: Perms, oc: Set<string>, titulo?: string) {
  const ve = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([id]) => !oc.has(id)));
  const f = filterTree(TREE.people.map(p => p.id).filter(id => !oc.has(id)));
  const tree = !oc.size ? TREE : { ...f, config: TREE.config && { ...TREE.config, egos: TREE.config.egos.filter(e => !oc.has(e.id)) } };
  const { ocultar: _o, tudo: _t, ...perm } = pm, contact = contactsFor(pm, edits, acl);
  const page = withTitle(pm.admin ? PAGE : strip(PAGE, 'ADM'), titulo);
  return fill(page, {
    TREE: safe(titulo ? { ...tree, config: { ...tree.config, titulo } } : tree),
    API: 'true',
    SHARE: 'null',
    WHO: safe(who),
    ME: safe(personOf(acl, who)),
    EDITS: safe(publicEdits(ve(edits))),
    PERM: safe(perm),
    CONTACT: safe(contact && ve(contact)),
  });
}

/** Página de um link partilhado: só as pessoas do link, sem nada privado. Com `fotos` (data:) é a prenda, um ficheiro que abre sozinho (ver prenda.ts). */
export function renderShared(edits: Edits, share: { t: string; label: string; ids: string[]; exp: string | null; fotos?: Record<string, string> }, titulo?: string) {
  const mine: Edits = {};
  for (const id of share.ids) if (edits[id]) mine[id] = edits[id];
  const page = withTitle(strip(strip(PAGE, 'ADM'), 'PRIV'), titulo).replace(/<select id="egoSel">[\s\S]*?<\/select>/, '<select id="egoSel"></select>');
  return fill(page, {
    TREE: safe(titulo ? { ...filterTree(share.ids), config: { ...TREE.config, titulo } } : filterTree(share.ids)),
    API: 'false',
    SHARE: safe({ t: share.t, label: share.label, root: share.ids[0], exp: share.exp, ...(share.fotos ? { fotos: share.fotos } : {}) }),
    WHO: '""',
    ME: '""',
    EDITS: safe(publicEdits(mine)),
    PERM: 'null',
    CONTACT: 'null',
  });
}

/** Página de uma árvore ligada (ver ligar.ts): a mesma página, só de leitura, com os dados que vieram da outra instalação. */
export function renderLigada(arvore: { titulo: string }, x: { root: string; liga: { titulo: string } & Record<string, unknown> }) {
  const page = withTitle(strip(strip(PAGE, 'ADM'), 'PRIV'), arvore.titulo).replace(/<select id="egoSel">[\s\S]*?<\/select>/, '<select id="egoSel"></select>');
  return fill(page, {
    TREE: safe({ casn: {}, jump: [], config: { titulo: arvore.titulo, ficheiro: 'arvore-ligada', egos: [], lados: { p: 'Um lado', m: 'O outro lado' }, falecidos: [] }, ...arvore }),
    API: 'false',
    SHARE: safe({ t: '', label: arvore.titulo, root: x.root, exp: null, liga: x.liga }),
    WHO: '""',
    ME: '""',
    EDITS: 'null',
    PERM: 'null',
    CONTACT: 'null',
  });
}
