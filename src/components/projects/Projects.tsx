import { useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, ArrowUpRight, Pencil, Plus, Sprout, Trash2 } from 'lucide-react';
import type { Archive as ArchiveState, Basis, Project, ProjectType, Snapshot, Status } from '../../models';
import { projectTypes, statuses } from '../../models';
import { api, save } from '../../services/api';
import { lifecycle, matchesStatus, today } from '../../utilities/finance';
import { Empty, ErrorNotice, Field, Modal, Pagination, SubmitButton } from '../shared/UI';

export function ProjectForm({ project, snapshot, close, saved }: { project?: Project; snapshot: Snapshot; close: () => void; saved: () => void }) {
  const [title, setTitle] = useState(project?.title ?? '');
  const [projectType, setType] = useState<ProjectType>(project?.projectType ?? 'CROP');
  const [description, setDescription] = useState(project?.description ?? '');
  const [reference, setReference] = useState(project?.reference ?? '');
  const [startDate, setStart] = useState(project?.startDate ?? today(snapshot.workspace.timezone));
  const [endDate, setEnd] = useState(project?.endDate ?? '');
  const [basis, setBasis] = useState<Basis | ''>(project?.transportRecordingBasis ?? '');
  const [basisNote, setBasisNote] = useState('');
  const [confirmBasis, setConfirmBasis] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const basisChanged = Boolean(project && project.projectType === 'TRANSPORT' && projectType === 'TRANSPORT' && project.transportRecordingBasis !== basis);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!title.trim()) throw new Error('Enter a project title.');
      if (endDate && endDate < startDate) throw new Error('End date must be on or after start date.');
      await save(`/projects${project ? `/${project.recordId}` : ''}`, {
        ...project, title: title.trim(), projectType, description, reference: reference.trim() || null,
        startDate, endDate: endDate || null, archivedAt: project?.archivedAt ?? null,
        transportRecordingBasis: projectType === 'TRANSPORT' ? basis : null,
        ...(basisChanged ? { confirmBasisChange: confirmBasis, basisChangeNote: `${today(snapshot.workspace.timezone)}: ${basisNote.trim()}` } : {}),
      }, Boolean(project));
      saved(); close();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Project could not be saved.'); }
    finally { setBusy(false); }
  }
  return <Modal title={project ? 'Edit project' : 'Start a new project'} close={() => { if (!busy) close(); }}><form onSubmit={submit} className="form-stack"><ErrorNotice message={error} /><fieldset disabled={busy}><Field label="Project title"><input required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} placeholder="Give your next chapter a name" /></Field><div className="form-grid"><Field label="Project type"><select value={projectType} onChange={e => setType(e.target.value as ProjectType)}>{Object.entries(projectTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field><Field label="Reference (optional)"><input maxLength={200} value={reference} onChange={e => setReference(e.target.value)} /></Field><Field label="Start date"><input required type="date" value={startDate} onChange={e => setStart(e.target.value)} /></Field><Field label="End date (optional)"><input type="date" min={startDate} value={endDate} onChange={e => setEnd(e.target.value)} /></Field></div><Field label="Description (optional)"><textarea maxLength={4000} rows={3} value={description} onChange={e => setDescription(e.target.value)} /></Field>{projectType === 'TRANSPORT' && <><Field label="Transport recording basis" hint="Record either gross fares or owner remittances, never both. This prevents double counting."><select required value={basis} onChange={e => setBasis(e.target.value as Basis)}><option value="">Choose one basis</option><option value="GROSS_FARES">Gross fares</option><option value="OWNER_REMITTANCE">Owner remittances</option></select></Field>{basisChanged && <div className="notice warning block"><p>Changing basis affects how you interpret all transport records. Existing entries are not converted.</p><Field label="Reason for changing basis" hint="A dated note will be retained in the project description."><textarea required maxLength={1000} value={basisNote} onChange={e => setBasisNote(e.target.value)} /></Field><label className="check"><input type="checkbox" required checked={confirmBasis} onChange={e => setConfirmBasis(e.target.checked)} />I confirm this change and will not double count fares and remittances.</label></div>}</>}</fieldset><div className="modal-actions"><button type="button" className="button" disabled={busy} onClick={close}>Cancel</button><SubmitButton busy={busy}>{project ? 'Save project' : 'Create project'}</SubmitButton></div></form></Modal>;
}

export function Projects({ snapshot, changed }: { snapshot: Snapshot; changed: () => void }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState<ProjectType | 'ALL'>('ALL');
  const [status, setStatus] = useState<Status>('ALL');
  const [archive, setArchive] = useState<ArchiveState>('UNARCHIVED');
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState('updated');
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const date = today(snapshot.workspace.timezone);
  const filtered = snapshot.projects.filter(p => !p.deletedAt && (type === 'ALL' || p.projectType === type) && matchesStatus(p, status, date) && (archive === 'ALL' || (archive === 'ARCHIVED') === Boolean(p.archivedAt)) && `${p.title} ${p.description} ${p.reference ?? ''}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title) : sort === 'start' ? b.startDate.localeCompare(a.startDate) : b.updatedAt.localeCompare(a.updatedAt));
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / 9) - 1));
  async function action(project: Project, remove: boolean) {
    const operation = remove ? 'Delete' : project.archivedAt ? 'Restore' : 'Archive';
    if (!window.confirm(`${operation} “${project.title}”? ${remove ? 'Projects with any linked records cannot be deleted; archive them instead.' : 'All historical cash flow will be preserved.'}`)) return;
    setBusy(project.recordId); setError('');
    try {
      if (remove) await api(`/projects/${project.recordId}?revision=${project.revision}`, { method: 'DELETE' });
      else await save(`/projects/${project.recordId}`, { ...project, archivedAt: project.archivedAt ? null : new Date().toISOString() }, true);
      changed();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Project could not be updated.'); }
    finally { setBusy(''); }
  }
  return <><div className="section-heading"><div><span className="eyebrow">MAKE ROOM FOR WHAT’S NEXT</span><h2>Your projects<span className="count-badge">{snapshot.projects.length}</span></h2><p>A home for every venture, from first plans to the final harvest.</p></div><button className="button primary" onClick={() => setEditing('new')}><Plus size={18} />New project</button></div><ErrorNotice message={error} /><section className="filter-panel"><div className="filters directory-filters"><Field label="Find a project"><input type="search" placeholder="Name, description, reference…" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></Field><Field label="Project type"><select value={type} onChange={e => { setType(e.target.value as typeof type); setPage(0); }}><option value="ALL">All project types</option>{Object.entries(projectTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field><Field label="Lifecycle"><select value={status} onChange={e => { setStatus(e.target.value as Status); setPage(0); }}>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field><Field label="Archive"><select value={archive} onChange={e => { setArchive(e.target.value as ArchiveState); setPage(0); }}><option value="UNARCHIVED">Unarchived</option><option value="ALL">All projects</option><option value="ARCHIVED">Archived</option></select></Field></div></section><div className="list-heading"><span>{filtered.length} matching projects · lifecycle as of {date}</span><label>Sort by <select aria-label="Sort projects" value={sort} onChange={e => { setSort(e.target.value); setPage(0); }}><option value="updated">Recently updated</option><option value="title">Project title</option><option value="start">Newest start date</option></select></label></div>{!filtered.length ? <Empty title="A little space for your next big idea.">Create a project to begin tracking, or adjust your filters.</Empty> : <div className="project-grid">{filtered.slice(safePage * 9, safePage * 9 + 9).map(project => <article className="project-card" key={project.recordId}><div className="project-card-top"><span className={`project-icon ${project.projectType.toLowerCase()}`}><Sprout size={24} aria-hidden="true" /></span><span className={`badge ${project.archivedAt ? 'muted' : lifecycle(project, date).toLowerCase()}`}>{project.archivedAt ? 'Archived' : lifecycle(project, date).toLowerCase()}</span></div><span className="eyebrow">{projectTypes[project.projectType]}</span><h3>{project.title}</h3><p className="project-description">{project.description || 'No description added.'}</p><div className="project-dates"><span>STARTED <b>{project.startDate}</b></span><span>{project.endDate ? 'ENDS' : 'DURATION'}<b>{project.endDate || 'Open-ended'}</b></span></div>{project.transportRecordingBasis && <small className="basis-label">{project.transportRecordingBasis === 'GROSS_FARES' ? 'Gross fares' : 'Owner remittances'} only</small>}<div className="project-actions"><button className="text-button" onClick={() => setEditing(project)}><Pencil size={14} />Edit project<ArrowUpRight size={14} /></button><div><button className="icon-button" aria-label={`${project.archivedAt ? 'Restore' : 'Archive'} ${project.title}`} disabled={Boolean(busy)} onClick={() => void action(project, false)}>{project.archivedAt ? <ArchiveRestore size={17} /> : <Archive size={17} />}</button><button className="icon-button danger-text" aria-label={`Delete ${project.title}`} disabled={Boolean(busy) || snapshot.transactions.some(t => t.projectId === project.recordId)} title="Delete only projects with no linked records" onClick={() => void action(project, true)}><Trash2 size={16} /></button></div></div></article>)}</div>}<Pagination count={filtered.length} size={9} page={safePage} setPage={setPage} />{editing && <ProjectForm project={editing === 'new' ? undefined : editing} snapshot={snapshot} saved={changed} close={() => setEditing(null)} />}</>;
}
