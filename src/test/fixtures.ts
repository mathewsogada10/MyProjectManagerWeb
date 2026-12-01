import type { Category, Project, Report, Session, Snapshot, Transaction } from '../models';

export const meta = { revision: 1, createdAt: '2026-03-01T12:00:00Z', updatedAt: '2026-03-01T12:00:00Z', deletedAt: null };
export const project: Project = { ...meta, recordId: '11111111-1111-4111-8111-111111111111', projectType: 'EQUIPMENT_SERVICES', title: 'Field services', description: '', reference: null, startDate: '2026-01-01', endDate: '2026-02-28', archivedAt: null, transportRecordingBasis: null };
export const revenueCategory: Category = { ...meta, recordId: '22222222-2222-4222-8222-222222222222', name: 'Service income', entryType: 'REVENUE', active: true };
export const expenseCategory: Category = { ...meta, recordId: '33333333-3333-4333-8333-333333333333', name: 'Fuel', entryType: 'EXPENSE', active: true };
export const transaction: Transaction = { ...meta, recordId: '44444444-4444-4444-8444-444444444444', projectId: project.recordId, type: 'REVENUE', transactionDate: '2026-02-01', title: 'Ploughing payment', categoryId: revenueCategory.recordId, amount: '100.00', currency: 'KES', reference: null, notes: 'Paid in full', quantity: '2', unit: 'ACRE', unitRate: '50.00' };
export const snapshot: Snapshot = { workspace: { workspaceId: '55555555-5555-4555-8555-555555555555', name: 'Green Valley', currency: 'KES', timezone: 'Africa/Nairobi' }, projects: [project], categories: [revenueCategory, expenseCategory], transactions: [transaction] };
export const session: Session = { authenticated: false, setupRequired: false, csrfToken: 'test-csrf-token', csrfHeaderName: 'X-CSRF-TOKEN' };
export const report: Report = { transactions: [transaction], count: 1, revenue: '100.00', expenses: '20.00', netProfit: '80.00', months: [{ month: '2026-02', revenue: '100.00', expenses: '20.00', netProfit: '80.00' }] };
