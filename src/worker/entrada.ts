// A regra de entrada do Cloudflare Access: a lista de emails que podem fazer login.
import { ACCESS_REGRA } from './config';

type Regra = Record<string, unknown> & { include: { email?: { email: string } }[] };

/** Põe ou tira um email da regra. 'sem': o site não está autorizado a mudá-la (falta ACCESS_REGRA ou o segredo ACCESS_TOKEN). */
export async function mudaEntrada(token: string | undefined, email: string, entra: boolean): Promise<'feito' | 'sem' | 'falhou'> {
  if (!token || !ACCESS_REGRA) return 'sem';
  const pede = async (o?: RequestInit) => {
    const r = await fetch('https://api.cloudflare.com/client/v4' + ACCESS_REGRA, { ...o, headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' } });
    const j = (await r.json()) as { success: boolean; result: Regra };
    if (!r.ok || !j.success) throw new Error('Cloudflare: ' + r.status);
    return j.result;
  };
  try {
    const { id: _i, uid: _u, created_at: _c, updated_at: _a, reusable: _r, app_count: _n, ...regra } = await pede();
    const include = regra.include.filter(x => x.email?.email.toLowerCase() !== email);
    if (entra) include.push({ email: { email } });
    // Uma regra sem ninguém não é aceite, e nunca faz sentido.
    if (!include.length) return 'falhou';
    if (entra || include.length !== regra.include.length) await pede({ method: 'PUT', body: JSON.stringify({ ...regra, include }) });
    return 'feito';
  } catch (e) {
    console.error('Regra de entrada:', e);
    return 'falhou';
  }
}
