import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from './App';
import { report, session, snapshot } from './test/fixtures';

it('reloads monthly lines for the selected From/Through period, including empty months and losses', async () => {
  const months = [
    { month: '2026-01', revenue: '100.00', expenses: '20.00', netProfit: '80.00' },
    { month: '2026-02', revenue: '0.00', expenses: '0.00', netProfit: '0.00' },
    { month: '2026-03', revenue: '0.00', expenses: '50.00', netProfit: '-50.00' },
  ];
  const fetch = vi.fn().mockImplementation(async (path: string) => {
    if (path === '/api/auth/session') return Response.json({ ...session, authenticated: true });
    if (path === '/api/data') return Response.json(snapshot);
    if (path.startsWith('/api/report?')) {
      const params = new URL(path, 'http://localhost').searchParams;
      return Response.json(params.get('from') === '2026-01-15' && params.get('to') === '2026-03-10'
        ? { ...report, months, revenue: '100.00', expenses: '70.00', netProfit: '30.00' } : report);
    }
    throw new Error(`Unexpected request ${path}`);
  });
  vi.stubGlobal('fetch', fetch);
  render(<App />);
  expect(await screen.findByText('A good day to grow.')).toBeVisible();
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-15' } });
  fireEvent.change(screen.getByLabelText('Through'), { target: { value: '2026-03-10' } });
  const chart = await screen.findByRole('img', { name: /from 2026-01 through 2026-03/ });
  expect(chart.querySelectorAll('polyline')).toHaveLength(3);
  for (const line of chart.querySelectorAll('polyline')) expect(line.getAttribute('points')?.split(' ')).toHaveLength(3);
  expect(screen.getByText('2026-03 Net profit: KES -50.00')).toBeInTheDocument();
  expect(fetch.mock.calls.some(([path]) => path.includes('from=2026-01-15&to=2026-03-10'))).toBe(true);
});

it('completes real-client login/data/logout orchestration and rotates CSRF after each transition', async () => {
  const user = userEvent.setup(); let authenticated = false; let token = 1;
  const fetch = vi.fn().mockImplementation(async (path: string, init?: RequestInit) => {
    if (path === '/api/auth/session') return Response.json({ ...session, authenticated, csrfToken: `token-${token}` });
    if (path === '/api/auth/login') { authenticated = true; token++; return new Response(null, { status: 204 }); }
    if (path === '/api/auth/logout') { authenticated = false; token++; return new Response(null, { status: 204 }); }
    if (path === '/api/data') return Response.json(snapshot);
    if (path.startsWith('/api/report?')) return Response.json(report);
    throw new Error(`Unexpected request ${path} ${init?.method}`);
  });
  vi.stubGlobal('fetch', fetch);
  render(<App />);
  await user.type(await screen.findByLabelText('Username'), 'owner');
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('A good day to grow.')).toBeVisible();
  expect(screen.getByText('Ploughing payment')).toBeVisible();
  const login = fetch.mock.calls.find(([path]) => path === '/api/auth/login')!;
  expect(new Headers(login[1].headers).get('X-CSRF-TOKEN')).toBe('token-1');
  await user.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Welcome back.')).toBeVisible();
  expect(screen.queryByText('Ploughing payment')).not.toBeInTheDocument();
  const logout = fetch.mock.calls.find(([path]) => path === '/api/auth/logout')!;
  expect(new Headers(logout[1].headers).get('X-CSRF-TOKEN')).toBe('token-2');
  expect(fetch.mock.calls.filter(([path]) => path === '/api/auth/session')).toHaveLength(3);
});

it('removes private financial content immediately on an expired-session response', async () => {
  const user = userEvent.setup(); let expired = false;
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (path: string) => {
    if (path === '/api/auth/session') return Response.json({ ...session, authenticated: !expired });
    if (expired) return Response.json({ message: 'Session expired.' }, { status: 401 });
    if (path === '/api/data') return Response.json(snapshot);
    if (path.startsWith('/api/report?')) return Response.json(report);
    throw new Error(`Unexpected request ${path}`);
  }));
  render(<App />);
  expect(await screen.findByText('Ploughing payment')).toBeVisible();
  expired = true;
  await user.click(screen.getByRole('button', { name: 'Refresh all records' }));
  await waitFor(() => expect(screen.getByText('Welcome back.')).toBeVisible());
  expect(screen.queryByText('Ploughing payment')).not.toBeInTheDocument();
  expect(screen.queryByText('Green Valley')).not.toBeInTheDocument();
});

it('shows a retryable public-session failure without a refetch loop when the server is misconfigured', async () => {
  const user = userEvent.setup();
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 })).mockResolvedValueOnce(Response.json(session));
  vi.stubGlobal('fetch', fetch);
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('401');
  expect(fetch).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Welcome back.')).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(2);
});
