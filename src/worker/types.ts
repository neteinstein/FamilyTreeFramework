import type tree from '../data/tree.json';

export type Person = (typeof tree.people)[number] & { [k: string]: unknown };
export type Couple = [string | null, string | null, string[]];
export interface Tree {
  /** Título, casal central e nomes dos lados (ver README). */
  config?: (typeof tree)['config'];
  people: Person[];
  couples: Couple[];
  sibl: [string, string][];
  cas: Record<string, string>;
  /** Notas de cada casamento (local, idades, testemunhas), com a mesma chave que `cas`. */
  casn?: Record<string, string>;
  /** Atalhos da lista "Ir para": [id, texto]. */
  jump: [string, string][];
}

export const PERMS = ['tudo', 'moradas', 'emails', 'editar', 'partilhar', 'profissoes'] as const;
export type Perm = (typeof PERMS)[number];
/** `tudo`: vê a árvore toda; sem ela, só a família direta (ver ocultos.ts). */
export type Perms = Record<Perm, boolean> & { admin: boolean; fechar: string[]; ocultar: string[] };
/** Permissões guardadas no KV (`acl`), por email. `admin`: administrador; `pessoa`: quem é na árvore; `fora`: já não entra. */
export type Acl = Record<string, Partial<Record<Perm, boolean>> & { fechar?: string[]; ocultar?: string[]; admin?: boolean; pessoa?: string; fora?: boolean }>;

/** Alterações feitas no site, por pessoa. `_by` e `_at` nunca chegam à página. */
export type Edit = Record<string, string | number | null | undefined> & { _by?: string; _at?: string; pf?: string };
export type Edits = Record<string, Edit>;

export interface Share { ids: string[]; label: string; by: string; at: string; exp?: string }
export interface Contact { a?: string; e?: string[]; pf?: string }

/** ACCESS_TOKEN (opcional): deixa o site mudar a regra de entrada no Cloudflare Access (ver entrada.ts). */
export interface Bindings { DATA: KVNamespace; ACCESS_TOKEN?: string }
/** `oc`: pessoas que quem entrou não pode ver (ver ocultos.ts). */
export interface Variables { email: string; acl: Acl; pm: Perms; oc: Set<string> }
export type AppEnv = { Bindings: Bindings; Variables: Variables };
