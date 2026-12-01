import { Filter, RotateCcw } from 'lucide-react';
import type { Filters, Snapshot } from '../../models';
import { statuses } from '../../models';
import { initialFilters } from '../../utilities/finance';
import { Field } from './UI';

export function ReportFilters({ filters, change, snapshot }: { filters: Filters; change: (filters: Filters) => void; snapshot: Snapshot }) {
  const update = <K extends keyof Filters>(key: K, value: Filters[K]) => change({ ...filters, [key]: value });
  return <section className="filter-panel" aria-label="Financial filters"><div className="filter-heading"><span><Filter size={16} aria-hidden="true" /> Refine your view</span><button className="text-button" onClick={() => change(initialFilters(snapshot.workspace.timezone))}><RotateCcw size={14} aria-hidden="true" /> Reset to this month</button></div><div className="filters">
    <Field label="From"><input type="date" value={filters.from} onChange={e => update('from', e.target.value)} /></Field>
    <Field label="Through"><input type="date" value={filters.to} onChange={e => update('to', e.target.value)} /></Field>
    <div className="field"><span className="field-label">Projects</span><details className="multi-select"><summary>{filters.projectIds.length ? `${filters.projectIds.length} selected` : 'All projects'}</summary><div className="multi-options"><button className="text-button" onClick={() => update('projectIds', [])}>Select all projects</button>{snapshot.projects.map(project => <label className="check" key={project.recordId}><input type="checkbox" checked={filters.projectIds.includes(project.recordId)} onChange={e => update('projectIds', e.target.checked ? [...filters.projectIds, project.recordId] : filters.projectIds.filter(id => id !== project.recordId))} />{project.title}{project.archivedAt ? ' (archived)' : ''}</label>)}{!snapshot.projects.length && <small>No projects yet.</small>}</div></details></div>
    <Field label="Lifecycle"><select value={filters.status} onChange={e => update('status', e.target.value as Filters['status'])}>{Object.entries(statuses).map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></Field>
    <Field label="Archive"><select value={filters.archive} onChange={e => update('archive', e.target.value as Filters['archive'])}><option value="ALL">All archive states</option><option value="UNARCHIVED">Unarchived</option><option value="ARCHIVED">Archived</option></select></Field>
    <Field label="Category"><select value={filters.categoryId} onChange={e => update('categoryId', e.target.value)}><option value="">All categories</option>{snapshot.categories.map(category => <option key={category.recordId} value={category.recordId}>{category.name} · {category.entryType.toLowerCase()}{!category.active ? ' (inactive)' : ''}</option>)}</select></Field>
    <Field label="Entry type"><select value={filters.type} onChange={e => update('type', e.target.value as Filters['type'])}><option value="ALL">Revenue & expenses</option><option value="REVENUE">Revenue only</option><option value="EXPENSE">Expenses only</option></select></Field>
    <Field label="Search records"><input type="search" value={filters.search} placeholder="Title, notes, reference…" onChange={e => update('search', e.target.value)} /></Field>
  </div><p className="filter-footnote">All filters combine. Clear both dates for the full recorded lifetime. Project dates never limit cash flow.</p></section>;
}
