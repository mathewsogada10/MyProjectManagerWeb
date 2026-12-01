import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react';
import type { EntryType, Filters, Report, Snapshot, Transaction } from '../../models';
import { api } from '../../services/api';
import { money, scaled } from '../../utilities/finance';
import { Empty, ErrorNotice, Pagination, Summary } from '../shared/UI';
import { ExportButtons } from '../shared/ExportButtons';

export function Ledger({ report, snapshot, filters, add, edit, changed }: { report: Report; snapshot: Snapshot; filters: Filters; add: (type: EntryType) => void; edit: (entry: Transaction) => void; changed: () => void }) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState('date-desc');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const rows = [...report.transactions].sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'amount') { const delta = scaled(b.amount) - scaled(a.amount); return delta > 0n ? 1 : delta < 0n ? -1 : 0; }
    return sort === 'date-asc' ? a.transactionDate.localeCompare(b.transactionDate) : b.transactionDate.localeCompare(a.transactionDate) || b.createdAt.localeCompare(a.createdAt);
  });
  const safePage = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  async function remove(entry: Transaction) {
    if (!window.confirm(`Delete “${entry.title}”? It will be removed from totals. A tombstone is retained in portable backups.`)) return;
    setBusy(entry.recordId); setError('');
    try { await api(`/transactions/${entry.recordId}?revision=${entry.revision}`, { method: 'DELETE' }); changed(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not delete the entry.'); }
    finally { setBusy(''); }
  }
  return <><div className="section-heading compact"><div><span className="eyebrow">EVERY ENTRY TELLS PART OF THE STORY</span><h2>Your financial ledger</h2><p>Real money in. Real money out. Everything in its place.</p></div><div className="button-group"><button className="button" onClick={() => add('EXPENSE')}><Plus size={16} />Expense</button><button className="button primary" onClick={() => add('REVENUE')}><Plus size={16} />Revenue</button></div></div><Summary totals={report} currency={snapshot.workspace.currency} count={report.count} /><ErrorNotice message={error} /><section className="panel"><div className="panel-heading"><div><h3>All matching entries <span className="count-badge">{report.count}</span></h3><p>Totals and exports cover every match, across every page.</p></div><ExportButtons filters={filters} /></div><div className="list-heading inset"><span>{report.count} records · sorted locally</span><label>Sort by <select aria-label="Sort entries" value={sort} onChange={e => { setSort(e.target.value); setPage(0); }}><option value="date-desc">Newest first</option><option value="date-asc">Oldest first</option><option value="amount">Largest amount</option><option value="title">Title A–Z</option></select></label></div>{!rows.length ? <Empty title="Nothing here, just yet.">Try a wider date range, adjust your filters, or add your first entry.</Empty> : <div className="table-scroll"><table><caption className="sr-only">Filtered financial entries. Totals above cover all {report.count} records, not only this page.</caption><thead><tr><th scope="col">Entry / reference</th><th scope="col">Project</th><th scope="col">Date</th><th scope="col">Category</th><th scope="col" className="numeric">Amount</th><th scope="col">Actions</th></tr></thead><tbody>{rows.slice(safePage * 10, safePage * 10 + 10).map(entry => <tr key={entry.recordId}><td><div className="entry-title"><span className={`entry-direction ${entry.type.toLowerCase()}`}>{entry.type === 'REVENUE' ? <ArrowDownLeft size={17} aria-label="Revenue" /> : <ArrowUpRight size={17} aria-label="Expense" />}</span><div><strong>{entry.title}</strong><small>{entry.type === 'REVENUE' ? 'Revenue' : 'Expense'}{entry.reference ? ` · ${entry.reference}` : ''}{entry.quantity ? ` · ${entry.quantity} ${entry.unit?.toLowerCase()} × ${entry.unitRate}` : ''}</small>{entry.notes && <small className="entry-notes">{entry.notes}</small>}</div></div></td><td>{snapshot.projects.find(p => p.recordId === entry.projectId)?.title ?? entry.projectId}</td><td className="nowrap">{entry.transactionDate}</td><td>{snapshot.categories.find(c => c.recordId === entry.categoryId)?.name ?? entry.categoryId}</td><td className={`numeric nowrap ${entry.type === 'REVENUE' ? 'positive' : ''}`}>{entry.type === 'REVENUE' ? '+' : '−'}{money(entry.amount, entry.currency)}</td><td><div className="row-actions"><button className="icon-button" aria-label={`Edit ${entry.title}`} onClick={() => edit(entry)} disabled={Boolean(busy)}><Pencil size={16} /></button><button className="icon-button danger-text" aria-label={`Delete ${entry.title}`} onClick={() => void remove(entry)} disabled={Boolean(busy)}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div>}<Pagination count={rows.length} page={safePage} setPage={setPage} /></section></>;
}
