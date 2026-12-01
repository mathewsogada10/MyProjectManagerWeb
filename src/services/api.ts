import type { Session } from '../models';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); this.name = 'ApiError'; }
}
let csrf: Pick<Session, 'csrfToken' | 'csrfHeaderName'> | null = null;
export function setCsrf(session: Session): void { csrf = session; }

async function response(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !(init.body instanceof URLSearchParams)) headers.set('Content-Type', 'application/json');
  if (init.method && init.method !== 'GET') {
    if (!csrf) throw new Error('Your security session is not ready. Refresh and try again.');
    headers.set(csrf.csrfHeaderName, csrf.csrfToken);
  }
  let res: Response;
  try { res = await fetch(`/api${path}`, { ...init, headers, credentials: 'same-origin', cache: 'no-store' }); }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (!res.ok) {
    let message = `Request failed (${res.status}). Please try again.`;
    try { const body: unknown = await res.json(); if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') message = body.message; } catch { /* Non-JSON proxy errors still surface their HTTP status. */ }
    if (res.status === 401 && path !== '/auth/login' && path !== '/auth/session') window.dispatchEvent(new Event('session-expired'));
    if (res.status === 403) message += ' Refresh this page to renew your security session before retrying.';
    if (res.status === 409) message += ' Refresh records, then reopen the editor or preview the transfer again before retrying. Your changes were not applied.';
    throw new ApiError(message, res.status);
  }
  return res;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await response(path, init);
  if (res.status === 204) return undefined as T;
  const body = await res.text();
  if (!body) return undefined as T;
  try { return JSON.parse(body) as T; }
  catch { throw new Error('The server returned an invalid response. Refresh and try again.'); }
}
export function save<T>(path: string, body: unknown, update = false): Promise<T> {
  return api<T>(path, { method: update ? 'PUT' : 'POST', body: JSON.stringify(body) });
}
export async function fetchSession(signal?: AbortSignal): Promise<Session> {
  const session = await api<Session>('/auth/session', signal ? { signal } : undefined);
  setCsrf(session);
  return session;
}

export async function download(path: string, fallback: string): Promise<void> {
  const res = await response(path);
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const filename = disposition.match(/filename="?([^";]+)"?/)?.[1] ?? fallback;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.replace(/[\\/]/g, '_');
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
