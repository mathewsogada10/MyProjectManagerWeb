import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { Auth } from './Auth';
import { api, fetchSession, save } from '../../services/api';
import { session } from '../../test/fixtures';

vi.mock('../../services/api', () => ({ api: vi.fn().mockResolvedValue(undefined), save: vi.fn().mockResolvedValue(undefined), fetchSession: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); });

it('submits URL-encoded credentials then refreshes the CSRF session after login', async () => {
  const user = userEvent.setup(); const authenticated = vi.fn();
  vi.mocked(fetchSession).mockResolvedValue({ ...session, authenticated: true, csrfToken: 'new-token' });
  render(<Auth session={session} authenticated={authenticated} />);
  await user.type(screen.getByLabelText('Username'), 'owner');
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(authenticated).toHaveBeenCalledWith(expect.objectContaining({ authenticated: true, csrfToken: 'new-token' })));
  const body = vi.mocked(api).mock.calls[0][1]?.body as URLSearchParams;
  expect(body.get('username')).toBe('owner'); expect(body.get('password')).toBe('a long password');
});

it('sets up an owner but does not silently log in', async () => {
  const user = userEvent.setup(); const authenticated = vi.fn();
  vi.mocked(fetchSession).mockResolvedValue({ ...session, setupRequired: false });
  render(<Auth session={{ ...session, setupRequired: true }} authenticated={authenticated} />);
  await user.type(screen.getByLabelText('Username'), 'owner');
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.type(screen.getByLabelText('Confirm password'), 'a long password');
  await user.type(screen.getByLabelText('Workspace name'), 'Green Valley');
  fireEvent.change(screen.getByLabelText('IANA timezone'), { target: { value: 'Africa/Nairobi' } });
  await user.click(screen.getByRole('button', { name: 'Create workspace' }));
  await waitFor(() => expect(authenticated).toHaveBeenCalledWith(expect.objectContaining({ authenticated: false, setupRequired: false })));
  expect(save).toHaveBeenCalledWith('/setup', expect.objectContaining({ username: 'owner', name: 'Green Valley', currency: 'KES', timezone: 'Africa/Nairobi' }));
  expect(api).not.toHaveBeenCalled();
});
