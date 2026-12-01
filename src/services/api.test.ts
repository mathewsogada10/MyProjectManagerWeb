import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, download, fetchSession, save, setCsrf } from './api';
import { session } from '../test/fixtures';

describe('same-origin authenticated API', () => {
  beforeEach(() => setCsrf(session));
  it('refreshes CSRF metadata from the session and sends it for JSON mutations', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ ...session, csrfToken: 'rotated', csrfHeaderName: 'X-SECURITY' })).mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    await fetchSession();
    await save('/projects', { title: 'New project' });
    const [url, options] = fetch.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('/api/projects');
    expect(options.credentials).toBe('same-origin');
    expect(new Headers(options.headers).get('X-SECURITY')).toBe('rotated');
    expect(new Headers(options.headers).get('Content-Type')).toBe('application/json');
  });
  it('does not override multipart boundaries or URL-encoded credentials', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const body = new FormData(); body.append('file', new File(['data'], 'transfer.zip'));
    await api('/transfers/preview', { method: 'POST', body });
    expect(new Headers(fetch.mock.calls[0][1].headers).has('Content-Type')).toBe(false);
    const credentials = new URLSearchParams({ username: 'owner', password: 'test-password' });
    await api('/auth/login', { method: 'POST', body: credentials });
    expect(fetch.mock.calls[1][1].body).toBe(credentials);
  });
  it('surfaces revision conflict messages and never silently retries a mutation', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ message: 'Revision conflict.' }, { status: 409 }));
    vi.stubGlobal('fetch', fetch);
    await expect(save('/transactions/id', { revision: 1 }, true)).rejects.toThrow(/Revision conflict.*Refresh/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('invalidates an expired session but never loops on failed login or public session failures', async () => {
    const expired = vi.fn(); window.addEventListener('session-expired', expired);
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(Response.json({ message: 'Sign in required' }, { status: 401 }))));
    await expect(api('/data')).rejects.toThrow('Sign in required');
    await expect(api('/auth/login', { method: 'POST', body: new URLSearchParams() })).rejects.toThrow();
    await expect(fetchSession()).rejects.toThrow();
    expect(expired).toHaveBeenCalledTimes(1);
    window.removeEventListener('session-expired', expired);
  });
  it('accepts empty successful mutation responses and exposes network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('')).mockRejectedValueOnce(new TypeError('Failed to fetch')));
    await expect(save('/projects', {})).resolves.toBeUndefined();
    await expect(api('/data')).rejects.toThrow(/Cannot reach the server/);
  });
  it('downloads the actual response bytes, uses the server filename, and revokes its object URL', async () => {
    vi.useFakeTimers();
    try {
      const create = vi.fn().mockReturnValue('blob:export-file');
      const revoke = vi.fn();
      class DownloadUrl extends URL { static createObjectURL = create; static revokeObjectURL = revoke; }
      vi.stubGlobal('URL', DownloadUrl);
      const clicked = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked(this.download, this.href); });
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new Uint8Array([80, 75, 3, 4]), { headers: { 'Content-Disposition': 'attachment; filename="all-matches.xlsx"', 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } })));
      await download('/exports/xlsx?type=REVENUE', 'fallback.xlsx');
      expect(create.mock.calls[0][0].size).toBe(4);
      expect(clicked).toHaveBeenCalledWith('all-matches.xlsx', 'blob:export-file');
      expect(document.querySelector('a[download]')).toBeNull();
      vi.advanceTimersByTime(1000);
      expect(revoke).toHaveBeenCalledWith('blob:export-file');
    } finally { vi.useRealTimers(); }
  });
});
