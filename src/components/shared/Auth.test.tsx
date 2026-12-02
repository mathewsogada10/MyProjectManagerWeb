import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { Auth } from './Auth';
import { api, fetchSession, save } from '../../services/api';
import { session } from '../../test/fixtures';
import { recoveryCodeSet } from '../../test/recoveryFixtures';

vi.mock('../../services/api', () => ({ api: vi.fn().mockResolvedValue(undefined), save: vi.fn().mockResolvedValue(undefined), fetchSession: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(save).mockReset().mockResolvedValue(undefined); });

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

it('shows setup codes once and requires saved acknowledgement before continuing without logging in', async () => {
  const user = userEvent.setup(); const authenticated = vi.fn();
  vi.mocked(fetchSession).mockResolvedValue({ ...session, setupRequired: false });
  vi.mocked(save).mockResolvedValue(recoveryCodeSet);
  render(<Auth session={{ ...session, setupRequired: true }} authenticated={authenticated} />);
  await user.type(screen.getByLabelText('Username'), 'owner');
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.type(screen.getByLabelText('Confirm password'), 'a long password');
  await user.type(screen.getByLabelText('Workspace name'), 'Green Valley');
  fireEvent.change(screen.getByLabelText('IANA timezone'), { target: { value: 'Africa/Nairobi' } });
  await user.click(screen.getByRole('button', { name: 'Create workspace' }));
  expect(await screen.findByText(recoveryCodeSet.codes[0])).toBeVisible();
  expect(authenticated).not.toHaveBeenCalled();
  expect(fetchSession).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await user.click(screen.getByRole('checkbox', { name: /I have saved my recovery codes/ }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(authenticated).toHaveBeenCalledWith(expect.objectContaining({ authenticated: false, setupRequired: false })));
  expect(save).toHaveBeenCalledWith('/setup', expect.objectContaining({ username: 'owner', name: 'Green Valley', currency: 'KES', timezone: 'Africa/Nairobi' }));
  expect(api).not.toHaveBeenCalled();
  expect(screen.queryByText(recoveryCodeSet.codes[0])).not.toBeInTheDocument();
});

it('redeems a saved code, confirms completion and fetches fresh CSRF before returning to sign in', async () => {
  const user = userEvent.setup(); const authenticated = vi.fn();
  vi.mocked(fetchSession).mockResolvedValue({ ...session, csrfToken: 'fresh-recovery-token' });
  render(<Auth session={session} authenticated={authenticated} />);
  await user.type(screen.getByLabelText('Username'), 'test-owner');
  await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
  expect(screen.getByLabelText('Username')).toHaveValue('test-owner');
  await user.type(screen.getByLabelText('Recovery code'), recoveryCodeSet.codes[0]);
  await user.type(screen.getByLabelText('New password'), 'test-only-new-password');
  await user.type(screen.getByLabelText('Confirm new password'), 'test-only-different-password');
  await user.click(screen.getByRole('button', { name: 'Reset password' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('passwords do not match');
  expect(save).not.toHaveBeenCalled();
  await user.clear(screen.getByLabelText('Confirm new password'));
  await user.type(screen.getByLabelText('Confirm new password'), 'test-only-new-password');
  await user.click(screen.getByRole('button', { name: 'Reset password' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Password reset.');
  expect(save).toHaveBeenCalledWith('/auth/recover', { username: 'test-owner', recoveryCode: recoveryCodeSet.codes[0], newPassword: 'test-only-new-password' });
  expect(authenticated).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Continue to sign in' }));
  await waitFor(() => expect(authenticated).toHaveBeenCalledWith(expect.objectContaining({ authenticated: false, csrfToken: 'fresh-recovery-token' })));
  expect(screen.getByLabelText('Password')).toHaveValue('');
  expect(api).not.toHaveBeenCalled();
});

it('shows failed or throttled recovery without claiming success or clearing the code', async () => {
  const user = userEvent.setup();
  vi.mocked(save).mockRejectedValue(new Error('Too many recovery attempts. Wait 15 minutes.'));
  render(<Auth session={session} authenticated={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
  await user.type(screen.getByLabelText('Username'), 'test-owner');
  await user.type(screen.getByLabelText('Recovery code'), recoveryCodeSet.codes[0]);
  await user.type(screen.getByLabelText('New password'), 'test-only-new-password');
  await user.type(screen.getByLabelText('Confirm new password'), 'test-only-new-password');
  await user.click(screen.getByRole('button', { name: 'Reset password' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Wait 15 minutes');
  expect(screen.getByLabelText('Recovery code')).toHaveValue(recoveryCodeSet.codes[0]);
  expect(screen.queryByRole('button', { name: 'Continue to sign in' })).not.toBeInTheDocument();
  expect(fetchSession).not.toHaveBeenCalled();
});

it('rejects a password above the UTF-8 byte limit before submitting recovery', async () => {
  const user = userEvent.setup();
  render(<Auth session={session} authenticated={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'test-owner' } });
  fireEvent.change(screen.getByLabelText('Recovery code'), { target: { value: recoveryCodeSet.codes[0] } });
  for (const label of ['New password', 'Confirm new password']) fireEvent.change(screen.getByLabelText(label), { target: { value: '\u00e9'.repeat(37) } });
  await user.click(screen.getByRole('button', { name: 'Reset password' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('at most 72 UTF-8 bytes');
  expect(save).not.toHaveBeenCalled();
});
