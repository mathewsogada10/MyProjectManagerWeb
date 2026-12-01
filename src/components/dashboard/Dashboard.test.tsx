import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Dashboard } from './Dashboard';
import { Ledger } from '../ledger/Ledger';
import { report, snapshot, transaction } from '../../test/fixtures';
import { initialFilters } from '../../utilities/finance';
import { download } from '../../services/api';

vi.mock('../../services/api', () => ({ download: vi.fn().mockResolvedValue(undefined), api: vi.fn() }));

it('toggles all three chart series independently and exports precisely the visible PDF series', async () => {
  const user = userEvent.setup();
  render(<Dashboard report={report} snapshot={snapshot} filters={{ ...initialFilters('UTC'), from: '2026-01-15', to: '2026-03-10' }} add={vi.fn()} ledger={vi.fn()} />);
  const revenue = screen.getByRole('checkbox', { name: 'Revenue' });
  const expenses = screen.getByRole('checkbox', { name: 'Expenses' });
  const profit = screen.getByRole('checkbox', { name: 'Net profit' });
  await user.click(revenue);
  expect(expenses).toBeChecked(); expect(profit).toBeChecked();
  await user.click(screen.getByText('Explore monthly data'));
  expect(screen.queryByRole('columnheader', { name: 'Revenue' })).not.toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Expenses' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'PDF report' }));
  expect(download).toHaveBeenCalledWith(expect.stringContaining('&series=expenses,netProfit'), 'fieldwork-report.pdf');
  expect(download).toHaveBeenCalledWith(expect.stringContaining('from=2026-01-15&to=2026-03-10'), 'fieldwork-report.pdf');
  expect(within(screen.getByRole('region', { name: 'Revenue' })).getByText('KES 100.00')).toBeVisible();
  await user.click(expenses); await user.click(profit);
  expect(screen.getByRole('button', { name: 'PDF report' })).toBeDisabled();
  expect(screen.getByText(/Choose one or more series/)).toBeVisible();
  await user.click(revenue);
  expect(screen.getByRole('button', { name: 'PDF report' })).toBeEnabled();
  expect(expenses).not.toBeChecked(); expect(profit).not.toBeChecked();
});

it('paginates and sorts ledger rows without recalculating all-match totals from the visible page', async () => {
  const user = userEvent.setup();
  const rows = Array.from({ length: 25 }, (_, i) => ({ ...transaction, recordId: `record-${i}`, title: `Entry ${String(i + 1).padStart(2, '0')}` }));
  render(<Ledger report={{ ...report, transactions: rows, count: 25, revenue: '2500.00', expenses: '0.00', netProfit: '2500.00' }} snapshot={snapshot} filters={initialFilters('UTC')} add={vi.fn()} edit={vi.fn()} changed={vi.fn()} />);
  expect(screen.getAllByRole('row')).toHaveLength(11);
  expect(screen.getByText('1–10 of 25 records')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('11–20 of 25 records')).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Revenue' })).getByText('KES 2,500.00')).toBeVisible();
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort entries' }), { target: { value: 'title' } });
  expect(screen.getByText('Entry 01')).toBeVisible();
  expect(screen.queryByText('Entry 11')).not.toBeInTheDocument();
});
