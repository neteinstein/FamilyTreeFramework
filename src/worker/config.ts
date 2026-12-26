import privado from '../data/privado.json';
import tree from '../data/tree.json';
import type { Perms } from './types';

// Muda estes três valores para os do teu site (ver README, "Publicar fechado no Cloudflare").
export const HOST = 'arvore.example.com';
export const ORIGIN = 'https://' + HOST;
/** Aplicação do Cloudflare Access que protege o site. */
export const ACCESS_TEAM = 'https://a-tua-equipa.cloudflareaccess.com';
export const ACCESS_AUD = 'aud-da-aplicacao-access';

/** Regra da aplicação do Access com a lista de emails que entram: `/accounts/<conta>/access/apps/<aplicação>/policies/<regra>` ('' se não quiseres geri-la no site). */
export const ACCESS_REGRA: string = '';

/** Administradores de origem (um email ou uma lista): não se podem tirar no site. */
export const ADMINS: string[] = ([] as string[]).concat(privado.admin);
export const COM_ACESSO: string[] = privado.comAcesso;
/** Email → id da pessoa na árvore (para abrir centrado nela). */
export const PESSOAS: Record<string, string> = privado.pessoas;
export const PROFISSOES: Record<string, string> = privado.profissoes;
export const MORADAS: Record<string, string> = privado.moradas;

export const DEFAULT_PERMS: Omit<Perms, 'admin' | 'fechar' | 'ocultar' | 'tudo'> = { moradas: false, emails: false, editar: true, partilhar: true, profissoes: false };
/** O casal central (os dois primeiros de `config.egos`): nunca pode ficar oculto. */
export const CENTRO: string[] = tree.config.egos.slice(0, 2).map(e => e.id);
/** Falecidos sem data de óbito (`config.falecidos`), como na página. */
export const FALECIDOS: string[] = tree.config.falecidos;
/** Limite de caracteres de cada campo editável. */
export const FIELDS: Record<string, number> = { n: 120, sh: 40, b: 10, bd: 30, pl: 80, res: 80, pf: 160, d: 10, dl: 80, bio: 900, note: 800 };
/** Validades possíveis de um link partilhado, em horas. */
export const TTL = [1, 8, 24, 168];
export const MAX_FOTO = 600000;
export const FOTO_TYPES = ['image/jpeg', 'image/webp', 'image/png'];

export const ID = /^[a-z0-9_]{1,16}$/;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TOKEN = /^[0-9a-f]{32}$/;
