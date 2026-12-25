/** Talks to the API. Without VITE_API_URL the panel runs on sample data, for previews and design work. */
export const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const live = apiUrl !== '';

export interface Session { token: string; expiresAt: string; account: { id: number; name: string; role: string; areas: string[] } }
const KEY = 'jewellery-admin-session';
// Kept for this tab only, so closing it signs out on shared computers.
const read = (): Session | null => { try { const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Session | null; return s && new Date(s.expiresAt) > new Date() ? s : null; } catch { return null; } };
export let session = live ? read() : null;
/** Runs whenever someone signs in or out. */
export const onSession: (() => void)[] = [];
export function setSession(s: Session | null) { session = s; onSession.forEach((f) => f()); try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* private mode: stays in memory */ } }
export const can = (area: string) => !live || !!session?.account.areas.includes(area);

export class ApiFailure extends Error { code: string; constructor(code: string, message: string) { super(message); this.code = code; } }
async function send(method: string, path: string, body?: unknown): Promise<Response> {
  let r: Response; const sent = session?.token;
  try {
    r = await fetch(apiUrl + path, { method, headers: { ...(session ? { authorization: `Bearer ${session.token}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiFailure('offline', 'Cannot reach the server. Check your connection and try again.'); }
  if (r.ok) return r;
  const e = await r.json().catch(() => null) as { error?: { code: string; message: string } } | null;
  if (r.status === 401 && sent) {
    // A late reply to an old sign-in must not end a new one.
    if (session?.token !== sent) throw new ApiFailure('signed_out', 'You have been signed out. Sign in again.');
    setSession(null); location.hash = 'login';
    throw new ApiFailure('signed_out', 'You have been signed out. Sign in again.'); }
  throw new ApiFailure(e?.error?.code ?? 'server_error', e?.error?.message ?? 'The server could not do that. Try again.');
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
export const get = async (path: string): Promise<Json> => (await send('GET', path)).json();
export const post = async (path: string, body?: unknown): Promise<Json> => (await send('POST', path, body)).json();
export const put = async (path: string, body: unknown): Promise<Json> => (await send('PUT', path, body)).json();
export const patch = async (path: string, body: unknown): Promise<Json> => (await send('PATCH', path, body)).json();
export const file = async (path: string) => (await send('GET', path)).blob();

/** Reads page after page, newest first, up to `cap` rows. */
export async function all(path: string, cap = 1000): Promise<{ items: Json[]; total: number }> {
  const part = (offset: number) => get(`${path}${path.includes('?') ? '&' : '?'}limit=100&offset=${offset}`);
  const first = await part(0), total = first.total as number, offsets: number[] = [];
  for (let o = 100; o < Math.min(total, cap); o += 100) offsets.push(o);
  const rest = await Promise.all(offsets.map(part));
  return { items: [first, ...rest].flatMap((p) => p.items as Json[]), total };
}
export const enc = encodeURIComponent;
