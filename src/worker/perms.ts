import { ADMINS, CENTRO, DEFAULT_PERMS, MORADAS, PESSOAS, PROFISSOES } from './config';
import { PERMS } from './types';
import type { Acl, Contact, Edits, Perms } from './types';

export function permsOf(acl: Acl, email: string | null | undefined): Perms {
  const e = (email || '').toLowerCase();
  const fechar = acl[e] && Array.isArray(acl[e].fechar) ? acl[e].fechar! : [];
  if (eAdmin(acl, e)) return { tudo: true, moradas: true, emails: true, editar: true, partilhar: true, profissoes: true, admin: true, fechar, ocultar: [] };
  const a = acl[e] || {}, o = { ...DEFAULT_PERMS, tudo: CENTRO.includes(personOf(acl, e)), admin: false, fechar, ocultar: Array.isArray(a.ocultar) ? a.ocultar : [] };
  for (const k of PERMS) if (typeof a[k] === 'boolean') o[k] = a[k];
  return o;
}

/** Administrador: os de origem e quem um administrador escolheu. Tem todas as permissões. */
export const eAdmin = (acl: Acl, e: string) => ADMINS.includes(e) || (acl[e]?.admin === true && !acl[e].fora);

/** Id da pessoa na árvore a que corresponde este email ('' se nenhuma). */
export const personOf = (acl: Acl, email: string | null | undefined) => { const e = (email || '').toLowerCase(); return acl[e]?.pessoa ?? PESSOAS[e] ?? ''; };

/** Moradas, emails e profissões que esta pessoa pode ver. null se nenhum. */
export function contactsFor(pm: Perms, edits: Edits, acl: Acl): Record<string, Contact> | null {
  if (!pm.moradas && !pm.emails && !pm.profissoes) return null;
  const o: Record<string, Contact> = {};
  const at = (id: string) => (o[id] = o[id] || {});
  if (pm.profissoes) {
    const pf: Record<string, string> = { ...PROFISSOES };
    for (const id in edits) if (edits[id] && typeof edits[id].pf === 'string') pf[id] = edits[id].pf!;
    for (const id in pf) if (pf[id]) at(id).pf = pf[id];
  }
  if (pm.moradas) for (const id in MORADAS) at(id).a = MORADAS[id];
  if (pm.emails) for (const e of new Set([...Object.keys(PESSOAS), ...Object.keys(acl)])) { const id = personOf(acl, e); if (!id || acl[e]?.fora) continue; const c = at(id); c.e = (c.e || []).concat(e); }
  return o;
}
