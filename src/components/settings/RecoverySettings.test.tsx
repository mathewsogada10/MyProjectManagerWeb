import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { api, save } from '../../services/api';
import { recoveryCodeSet } from '../../test/recoveryFixtures';
import { RecoverySettings } from './RecoverySettings';

vi.mock('../../services/api', () => ({ api: vi.fn(), save: vi.fn() }));
beforeEach(() => { vi.resetAllMocks(); vi.mocked(api).mockResolvedValue({ remainingCodes: 0 }); });

it('enrolls a legacy owner, shows codes once and refreshes the count after acknowledgement', async () => {
  const user = userEvent.setup();
  vi.mocked(save).mockResolvedValue(recoveryCodeSet);
  render(<RecoverySettings />);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('no recovery codes'));
  await user.type(screen.getByLabelText('Current password'), 'test-only-current-password');
  await user.click(screen.getByRole('button', { name: 'Generate new recovery codes' }));
  expect(await screen.findByText(recoveryCodeSet.codes[0])).toBeVisible();
  expect(save).toHaveBeenCalledWith('/auth/recovery-codes', { currentPassword: 'test-only-current-password' });
  vi.mocked(api).mockResolvedValue({ remainingCodes: 8 });
  await user.click(screen.getByRole('checkbox', { name: /I have saved my recovery codes/ }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('8 unused recovery codes'));
  expect(screen.queryByText(recoveryCodeSet.codes[0])).not.toBeInTheDocument();
  expect(screen.getByLabelText('Current password')).toHaveValue('');
});

it('does not present successful enrollment if the server response omits the codes', async () => {
  const user = userEvent.setup();
  vi.mocked(save).mockResolvedValue(undefined);
  render(<RecoverySettings />);
  await user.type(screen.getByLabelText('Current password'), 'test-only-current-password');
  await user.click(screen.getByRole('button', { name: 'Generate new recovery codes' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Recovery codes were not received');
  expect(screen.queryByRole('list', { name: 'Recovery codes' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Current password')).toHaveValue('');
});

it('surfaces current-password failures while leaving the existing code count unchanged', async () => {
  const user = userEvent.setup();
  vi.mocked(api).mockResolvedValue({ remainingCodes: 7 });
  vi.mocked(save).mockRejectedValue(new Error('Current password is incorrect; recovery codes were not changed'));
  render(<RecoverySettings />);
  await user.type(screen.getByLabelText('Current password'), 'test-only-wrong-password');
  await user.click(screen.getByRole('button', { name: 'Generate new recovery codes' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect');
  expect(screen.getByRole('status')).toHaveTextContent('7 unused recovery codes');
  expect(screen.queryByRole('list', { name: 'Recovery codes' })).not.toBeInTheDocument();
});
