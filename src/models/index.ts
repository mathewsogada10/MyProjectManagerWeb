export type EntryType = 'REVENUE' | 'EXPENSE';
export type ProjectType = 'CROP' | 'TRANSPORT' | 'LIVESTOCK' | 'EQUIPMENT_SERVICES';
export type Status = 'ALL' | 'PLANNED' | 'ACTIVE' | 'ONGOING' | 'ENDED';
export type Archive = 'ALL' | 'UNARCHIVED' | 'ARCHIVED';
export type Basis = 'GROSS_FARES' | 'OWNER_REMITTANCE';
export type Series = 'revenue' | 'expenses' | 'netProfit';
export type Theme = 'system' | 'light' | 'dark';
export interface RecordMeta {
  recordId: string; revision: number; createdAt: string; updatedAt: string; deletedAt: string | null;
}
export interface Workspace {
  workspaceId: string; name: string; currency: string; timezone: string;
}
export interface Project extends RecordMeta {
  projectType: ProjectType; title: string; description: string; reference: string | null;
  startDate: string; endDate: string | null; archivedAt: string | null; transportRecordingBasis: Basis | null;
}
export interface Category extends RecordMeta { name: string; entryType: EntryType; active: boolean }
export interface Transaction extends RecordMeta {
  projectId: string; type: EntryType; transactionDate: string; title: string; categoryId: string;
  amount: string; currency: string; reference: string | null; notes: string | null;
  quantity: string | null; unit: 'ACRE' | 'HOUR' | 'JOB' | null; unitRate: string | null;
}
export interface Snapshot { workspace: Workspace; projects: Project[]; categories: Category[]; transactions: Transaction[] }
export interface Session { authenticated: boolean; setupRequired: boolean; csrfToken: string; csrfHeaderName: string; username?: string }
export interface RecoveryCodeSet { username: string; codes: string[] }
export interface Totals { revenue: string; expenses: string; netProfit: string }
export interface Month extends Totals { month: string }
export interface Report extends Totals { transactions: Transaction[]; count: number; months: Month[] }
export interface Filters {
  from: string; to: string; projectIds: string[]; status: Status; archive: Archive;
  categoryId: string; search: string; type: 'ALL' | EntryType;
}
export type Choice = 'KEEP' | 'INCOMING';
export interface PreviewRow { entity: 'projects' | 'categories' | 'transactions'; recordId: string; title: string; action: 'NEW' | 'IDENTICAL' | 'CONFLICT' | 'DELETE' }
export interface TransferPreview {
  rows: PreviewRow[]; counts: { new: number; identical: number; conflict: number; deleted: number };
  workspaceConflict: boolean; canAdopt: boolean; workspace: Workspace;
  projected: Totals | null; projectedWarning?: string | null;
}
export interface ImportResult { created: number; unchanged: number; updated: number; deleted: number }
export const projectTypes: Record<ProjectType, string> = {
  CROP: 'Crop farming', TRANSPORT: 'Transport', LIVESTOCK: 'Livestock', EQUIPMENT_SERVICES: 'Equipment services',
};
export const statuses: Record<Status, string> = { ALL: 'All lifecycles', PLANNED: 'Planned', ACTIVE: 'Active (including ongoing)', ONGOING: 'Ongoing', ENDED: 'Ended' };
export const seriesLabels: Record<Series, string> = { revenue: 'Revenue', expenses: 'Expenses', netProfit: 'Net profit' };
