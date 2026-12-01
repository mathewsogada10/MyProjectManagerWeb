import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Tag } from 'lucide-react';
import type { Category, EntryType, Snapshot } from '../../models';
import { save } from '../../services/api';
import { Empty, ErrorNotice, Field, Modal, Pagination, SubmitButton } from '../shared/UI';

function CategoryForm({ category, snapshot, close, saved }: { category?: Category; snapshot: Snapshot; close: () => void; saved: () => void }) {
  const [name, setName] = useState(category?.name ?? '');
  const [entryType, setType] = useState<EntryType>(category?.entryType ?? 'REVENUE');
  const [active, setActive] = useState(category?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const referenced = snapshot.transactions.some(entry => entry.categoryId === category?.recordId);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!name.trim()) throw new Error('Enter a category name.');
      await save(`/categories${category ? `/${category.recordId}` : ''}`, { ...category, name: name.trim(), entryType, active }, Boolean(category));
      saved(); close();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Category could not be saved.'); }
    finally { setBusy(false); }
  }
  return <Modal title={category ? 'Edit category' : 'Create category'} close={() => { if (!busy) close(); }}><form className="form-stack" onSubmit={submit}><ErrorNotice message={error} /><fieldset disabled={busy}><Field label="Category name"><input required maxLength={200} value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Entry type" hint={referenced ? 'Linked records exist. The category type cannot change.' : 'The server also protects categories referenced by deleted records.'}><select value={entryType} disabled={referenced} onChange={e => setType(e.target.value as EntryType)}><option value="REVENUE">Revenue</option><option value="EXPENSE">Expense</option></select></Field><label className="check"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />Available for new entries</label><p className="help-text">Deactivate a category to stop using it. Existing entries and their totals are preserved.</p></fieldset><div className="modal-actions"><button className="button" type="button" onClick={close} disabled={busy}>Cancel</button><SubmitButton busy={busy}>Save category</SubmitButton></div></form></Modal>;
}

export function Categories({ snapshot, changed }: { snapshot: Snapshot; changed: () => void }) {
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [type, setType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const rows = snapshot.categories.filter(c => !c.deletedAt && (type === 'ALL' || c.entryType === type) && c.name.toLowerCase().includes(search.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  const safePage = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  return <section className="panel settings-panel"><div className="panel-heading"><div><h3><Tag size={19} aria-hidden="true" />Categories</h3><p>Keep your ledger organized in a way that makes sense to you.</p></div><button className="button" onClick={() => setEditing('new')}><Plus size={16} />New category</button></div><div className="filters inset"><Field label="Search categories"><input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></Field><Field label="Category type"><select value={type} onChange={e => { setType(e.target.value); setPage(0); }}><option value="ALL">All types</option><option value="REVENUE">Revenue</option><option value="EXPENSE">Expense</option></select></Field></div>{rows.length ? <div className="table-scroll"><table><caption className="sr-only">Revenue and expense categories, including inactive categories.</caption><thead><tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Availability</th><th scope="col">Actions</th></tr></thead><tbody>{rows.slice(safePage * 10, safePage * 10 + 10).map(c => <tr key={c.recordId}><td><strong>{c.name}</strong></td><td>{c.entryType === 'REVENUE' ? 'Revenue' : 'Expense'}</td><td><span className={`badge ${c.active ? 'active' : 'muted'}`}>{c.active ? 'Active' : 'Inactive'}</span></td><td><button className="icon-button" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}><Pencil size={16} /></button></td></tr>)}</tbody></table></div> : <Empty title="No categories match.">Add a category or adjust the search.</Empty>}<Pagination count={rows.length} page={safePage} setPage={setPage} />{editing && <CategoryForm category={editing === 'new' ? undefined : editing} snapshot={snapshot} saved={changed} close={() => setEditing(null)} />}</section>;
}
