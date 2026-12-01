import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { EntryForm } from './EntryForm';
import { ProjectForm } from '../projects/Projects';
import { project, revenueCategory, snapshot, transaction } from '../../test/fixtures';
import { save } from '../../services/api';

vi.mock('../../services/api', () => ({ save: vi.fn().mockResolvedValue(undefined), api: vi.fn() }));

it('requires cash and out-of-period confirmation and submits exact equipment quantity × rate', async () => {
  const user = userEvent.setup(); const saved = vi.fn();
  render(<EntryForm snapshot={snapshot} close={vi.fn()} saved={saved} />);
  await user.selectOptions(screen.getByLabelText('Project'), project.recordId);
  fireEvent.change(screen.getByLabelText('Transaction date'), { target: { value: '2026-03-01' } });
  await user.type(screen.getByLabelText('Entry title'), 'Acre service');
  await user.selectOptions(screen.getByLabelText('Category'), revenueCategory.recordId);
  await user.click(screen.getByRole('checkbox', { name: /Calculate service revenue/ }));
  await user.type(screen.getByLabelText('Quantity'), '1.005');
  await user.type(screen.getByLabelText('Rate (KES)'), '1.00');
  expect(screen.getByText('Total: KES 1.01')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Record revenue' }));
  expect(save).not.toHaveBeenCalled();
  await user.click(screen.getByRole('checkbox', { name: /money has actually been received/ }));
  await user.click(screen.getByRole('button', { name: 'Record revenue' }));
  expect(save).not.toHaveBeenCalled();
  await user.click(screen.getByRole('checkbox', { name: /out-of-period date is correct/ }));
  await user.click(screen.getByRole('button', { name: 'Record revenue' }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(save).toHaveBeenCalledWith('/transactions', expect.objectContaining({ amount: '1.01', quantity: '1.005', unit: 'ACRE', unitRate: '1.00', confirmOutsidePeriod: true }), false);
});

it('preserves revision and clears all service fields when changing to manual mode', async () => {
  vi.mocked(save).mockClear();
  const user = userEvent.setup();
  render(<EntryForm snapshot={snapshot} entry={transaction} saved={vi.fn()} close={vi.fn()} />);
  await user.click(screen.getByRole('checkbox', { name: /Calculate service revenue/ }));
  await user.click(screen.getByRole('checkbox', { name: /money has actually been received/ }));
  await user.click(screen.getByRole('button', { name: 'Save entry' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith(`/transactions/${transaction.recordId}`, expect.objectContaining({ revision: 1, quantity: null, unit: null, unitRate: null, amount: '100.00' }), true));
});

it('requires explicit transport basis change confirmation and a dated retained note', async () => {
  vi.mocked(save).mockClear();
  const user = userEvent.setup();
  const transport = { ...project, projectType: 'TRANSPORT' as const, transportRecordingBasis: 'GROSS_FARES' as const };
  render(<ProjectForm snapshot={snapshot} project={transport} saved={vi.fn()} close={vi.fn()} />);
  await user.selectOptions(screen.getByLabelText('Transport recording basis'), 'OWNER_REMITTANCE');
  await user.click(screen.getByRole('button', { name: 'Save project' }));
  expect(save).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText('Reason for changing basis'), 'Owner now receives remittances only.');
  await user.click(screen.getByRole('checkbox', { name: /confirm this change/ }));
  await user.click(screen.getByRole('button', { name: 'Save project' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith(`/projects/${project.recordId}`, expect.objectContaining({ confirmBasisChange: true, transportRecordingBasis: 'OWNER_REMITTANCE', basisChangeNote: expect.stringMatching(/^\d{4}-\d{2}-\d{2}: Owner now receives/) }), true));
});
