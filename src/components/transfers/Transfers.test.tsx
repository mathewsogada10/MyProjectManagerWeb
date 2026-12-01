import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { Transfers } from './Transfers';
import { api } from '../../services/api';
import { snapshot } from '../../test/fixtures';
import type { TransferPreview } from '../../models';

vi.mock('../../services/api', () => ({ api: vi.fn(), download: vi.fn() }));
const preview: TransferPreview = {
  rows: [{ entity: 'projects', recordId: 'p-one', title: 'Conflicted project', action: 'CONFLICT' }, { entity: 'transactions', recordId: 't-two', title: 'Deleted expense', action: 'DELETE' }],
  counts: { new: 0, identical: 0, conflict: 1, deleted: 1 }, workspaceConflict: true, canAdopt: true,
  workspace: snapshot.workspace, projected: { revenue: '100.00', expenses: '10.00', netProfit: '90.00' },
};
beforeEach(() => vi.mocked(api).mockReset());

it('gates import on adoption, all per-record conflict/deletion choices, and final confirmation', async () => {
  const user = userEvent.setup(); const changed = vi.fn();
  vi.mocked(api).mockResolvedValueOnce(preview).mockResolvedValueOnce({ created: 0, unchanged: 1, updated: 0, deleted: 1 });
  render(<Transfers changed={changed} />);
  const file = new File(['transfer data'], 'backup.zip', { type: 'application/zip' });
  await user.upload(screen.getByLabelText('Transfer file'), file);
  await user.click(screen.getByRole('button', { name: 'Preview file' }));
  expect(await screen.findByText('Incoming-file projection')).toBeVisible();
  expect(screen.getByText(/not your keep\/incoming selections/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Import selected state' })).toBeDisabled();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Resolution for projects: Conflicted project' }), 'KEEP');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Resolution for transactions: Deleted expense' }), 'INCOMING');
  const confirmed = screen.getByRole('checkbox', { name: /reviewed the changes/ });
  expect(confirmed).toBeDisabled();
  await user.click(screen.getByRole('checkbox', { name: /Adopt this workspace/ }));
  await user.click(confirmed);
  await user.click(screen.getByRole('button', { name: 'Import selected state' }));
  await waitFor(() => expect(changed).toHaveBeenCalledOnce());
  expect(changed).toHaveBeenCalledWith(snapshot.workspace.timezone);
  const body = vi.mocked(api).mock.calls[1][1]?.body as FormData;
  expect(body.get('file')).toBe(file);
  expect(JSON.parse(body.get('choices') as string)).toEqual({ 'projects:p-one': 'KEEP', 'transactions:t-two': 'INCOMING' });
  expect(body.get('adoptWorkspace')).toBe('true');
  expect(screen.getByRole('status')).toHaveTextContent('Import complete');
});

it('blocks an incompatible nonempty workspace and invalidates preview when file changes', async () => {
  const user = userEvent.setup();
  vi.mocked(api).mockResolvedValueOnce({ ...preview, canAdopt: false });
  render(<Transfers changed={vi.fn()} />);
  await user.upload(screen.getByLabelText('Transfer file'), new File(['one'], 'first.sqlite'));
  await user.click(screen.getByRole('button', { name: 'Preview file' }));
  expect(await screen.findByText(/separate empty installation/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Import selected state' })).toBeDisabled();
  expect(screen.queryByRole('checkbox', { name: /Adopt/ })).not.toBeInTheDocument();
  await user.upload(screen.getByLabelText('Transfer file'), new File(['two'], 'second.sqlite'));
  expect(screen.queryByText('Incoming-file projection')).not.toBeInTheDocument();
});

it('keeps every choice available when incoming deletions invalidate projection, without inventing zero totals', async () => {
  const user = userEvent.setup(); const changed = vi.fn();
  const projectedWarning = 'Incoming deletion would leave a live destination transaction without its project.';
  vi.mocked(api).mockResolvedValueOnce({ ...preview, workspaceConflict: false, canAdopt: false, projected: null, projectedWarning })
    .mockResolvedValueOnce({ created: 0, unchanged: 2, updated: 0, deleted: 0 });
  render(<Transfers changed={changed} />);
  await user.upload(screen.getByLabelText('Transfer file'), new File(['transfer data'], 'deletion-conflict.zip'));
  await user.click(screen.getByRole('button', { name: 'Preview file' }));
  expect(await screen.findByRole('status')).toHaveTextContent(projectedWarning);
  expect(screen.queryByRole('region', { name: 'Revenue' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Expenses' })).not.toBeInTheDocument();
  expect(screen.queryByText('KES 0.00')).not.toBeInTheDocument();
  const projectChoice = screen.getByRole('combobox', { name: 'Resolution for projects: Conflicted project' });
  const deletionChoice = screen.getByRole('combobox', { name: 'Resolution for transactions: Deleted expense' });
  expect(projectChoice).toBeEnabled(); expect(deletionChoice).toBeEnabled();
  await user.selectOptions(projectChoice, 'KEEP');
  await user.selectOptions(deletionChoice, 'KEEP');
  await user.click(screen.getByRole('checkbox', { name: /reviewed the changes/ }));
  expect(screen.getByRole('button', { name: 'Import selected state' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Import selected state' }));
  await waitFor(() => expect(changed).toHaveBeenCalledOnce());
  const body = vi.mocked(api).mock.calls[1][1]?.body as FormData;
  expect(JSON.parse(body.get('choices') as string)).toEqual({ 'projects:p-one': 'KEEP', 'transactions:t-two': 'KEEP' });
});
