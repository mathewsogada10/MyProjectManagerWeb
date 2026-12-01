import { useRef, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Database, FileArchive, ShieldCheck } from 'lucide-react';
import type { Choice, ImportResult, TransferPreview } from '../../models';
import { api, download } from '../../services/api';
import { Empty, ErrorNotice, Pagination, SubmitButton, Summary } from '../shared/UI';

export function Transfers({ changed }: { changed: (adoptedTimezone?: string) => void }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<TransferPreview>();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [adopt, setAdopt] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult>();
  const [page, setPage] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const requiredChoices = preview?.rows.filter(row => row.action === 'CONFLICT' || row.action === 'DELETE') ?? [];
  const remaining = requiredChoices.filter(row => !choices[`${row.entity}:${row.recordId}`]).length;
  const blocked = Boolean(preview?.workspaceConflict && (!preview.canAdopt || !adopt));
  const safePage = Math.min(page, Math.max(0, Math.ceil((preview?.rows.length ?? 0) / 10) - 1));
  function chooseFile(selected?: File) {
    setFile(selected); setPreview(undefined); setChoices({}); setAdopt(false); setConfirmed(false); setResult(undefined); setError(''); setPage(0);
    if (selected && selected.size > 25 * 1024 * 1024) setError('Choose a file at most 25 MiB.');
  }
  async function exportFile(format: 'csv' | 'sqlite') {
    setBusy(format); setError('');
    try { await download(`/transfers/export?format=${format}`, `fieldwork-transfer.${format === 'csv' ? 'zip' : 'sqlite'}`); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Export failed.'); }
    finally { setBusy(''); }
  }
  async function createPreview(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy('preview'); setError(''); setPreview(undefined); setChoices({}); setAdopt(false); setConfirmed(false); setResult(undefined); setPage(0);
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('Choose a file at most 25 MiB.');
      const body = new FormData(); body.append('file', file);
      setPreview(await api<TransferPreview>('/transfers/preview', { method: 'POST', body }));
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not preview this file.'); }
    finally { setBusy(''); }
  }
  async function importFile(event: FormEvent) {
    event.preventDefault();
    if (!file || !preview || remaining || blocked || !confirmed) return;
    setBusy('import'); setError('');
    try {
      const body = new FormData(); body.append('file', file); body.append('choices', JSON.stringify(choices)); body.append('adoptWorkspace', String(adopt));
      const imported = await api<ImportResult>('/transfers/import', { method: 'POST', body });
      setResult(imported); setPreview(undefined); setFile(undefined); setChoices({}); setAdopt(false); setConfirmed(false);
      if (inputRef.current) inputRef.current.value = '';
      changed(adopt ? preview.workspace.timezone : undefined);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Import failed. No records were changed.'); }
    finally { setBusy(''); }
  }
  return <><div className="section-heading"><div><span className="eyebrow">YOUR DATA. ALWAYS YOURS.</span><h2>Bring it with you.</h2><p>Back up your complete workspace or move seamlessly between devices.</p></div><span className="badge active"><ShieldCheck size={15} /> Private & portable</span></div><ErrorNotice message={error} />{result && <div className="notice success" role="status">Import complete: {result.created} created, {result.updated} updated, {result.deleted} deleted, {result.unchanged} unchanged.</div>}<div className="transfer-grid"><section className="panel transfer-card"><span className="transfer-icon"><ArrowDownToLine size={25} /></span><h3>Take a complete backup</h3><p>All projects, categories, and transactions — including archived projects and deletion tombstones. Current filters never limit these files.</p><div className="transfer-formats"><button className="button" disabled={Boolean(busy)} onClick={() => void exportFile('csv')}><FileArchive size={18} />{busy === 'csv' ? 'Exporting…' : 'Download CSV ZIP'}</button><button className="button" disabled={Boolean(busy)} onClick={() => void exportFile('sqlite')}><Database size={18} />{busy === 'sqlite' ? 'Exporting…' : 'Download SQLite'}</button></div><small>Portable schema v1 · exact decimal strings · no account credentials</small></section><section className="panel transfer-card"><span className="transfer-icon upload"><ArrowUpFromLine size={25} /></span><h3>A familiar workspace, a new home</h3><p>Upload an exported CSV ZIP or SQLite file. You’ll preview every change and choose how conflicts are resolved before anything is saved.</p><form onSubmit={createPreview} className="form-stack"><label className="upload-zone"><FileArchive size={24} /><span>{file?.name ?? 'Choose your transfer file'}</span><small>CSV ZIP or SQLite · maximum 25 MiB</small><input ref={inputRef} aria-label="Transfer file" type="file" accept=".zip,.sqlite,.sqlite3,.db" disabled={Boolean(busy)} onChange={event => chooseFile(event.target.files?.[0])} /></label><SubmitButton busy={busy === 'preview'} disabled={!file || Boolean(busy) || file.size > 25 * 1024 * 1024}>Preview file</SubmitButton></form></section></div>{preview && <section className="panel transfer-preview"><div className="panel-heading"><div><h3>Here’s what’s coming in</h3><p>{file?.name} · review before you commit</p></div><span className="badge muted">Nothing saved yet</span></div><div className="preview-counts"><span><b>{preview.counts.new}</b> New</span><span><b>{preview.counts.identical}</b> Identical</span><span><b>{preview.counts.conflict}</b> Conflicts</span><span><b>{preview.counts.deleted}</b> Deletions</span></div><div className="inset"><h4>Incoming-file projection</h4><p className="help-text">{preview.projected ? <>These totals use the incoming version of conflicts, <strong>not your keep/incoming selections below</strong>. Final totals are recalculated after the atomic import.</> : <>Incoming-file totals are unavailable. Review the conflicts below; the complete chosen state is validated at import.</>}</p>{preview.projected ? <Summary totals={preview.projected} currency={preview.workspace.currency} /> : <div className="notice warning" role="status">{preview.projectedWarning || 'The incoming projection violates record relationships. Resolve the conflicts before importing; totals cannot be projected.'}</div>}{preview.workspaceConflict && <div className={`notice ${preview.canAdopt ? 'warning' : 'error'} block`}><h4>A different workspace</h4><p>{preview.workspace.name} · {preview.workspace.currency} · {preview.workspace.timezone}</p>{preview.canAdopt ? <label className="check"><input type="checkbox" checked={adopt} disabled={Boolean(busy)} onChange={e => { setAdopt(e.target.checked); setConfirmed(false); }} />Adopt this workspace’s identity, currency, timezone, and metadata into this empty installation. Starter categories may be replaced. My owner account remains unchanged.</label> : <p>This installation already has projects or transactions. Import into a separate empty installation instead; adoption is not allowed here.</p>}</div>}</div><form onSubmit={importFile}>{preview.rows.length ? <div className="table-scroll"><table><caption>Transfer preview. Every conflict and deletion requires an explicit per-record choice. Absence from the file is never deletion.</caption><thead><tr><th scope="col">Record</th><th scope="col">Entity</th><th scope="col">Proposed action</th><th scope="col">Your choice</th></tr></thead><tbody>{preview.rows.slice(safePage * 10, safePage * 10 + 10).map(row => {
    const key = `${row.entity}:${row.recordId}`, required = row.action === 'CONFLICT' || row.action === 'DELETE';
    return <tr key={key}><td><strong>{row.title || '(Untitled record)'}</strong><small className="record-id">{row.recordId}</small></td><td>{row.entity}</td><td><span className={`badge ${required ? 'warning-badge' : 'muted'}`}>{row.action}</span></td><td>{required ? <select aria-label={`Resolution for ${row.entity}: ${row.title || row.recordId}`} disabled={Boolean(busy)} value={choices[key] ?? ''} onChange={event => { const choice = event.target.value; setChoices(current => { const next = { ...current }; if (choice) next[key] = choice as Choice; else delete next[key]; return next; }); setConfirmed(false); }}><option value="">Choose resolution</option><option value="KEEP">Keep destination</option><option value="INCOMING">Use incoming{row.action === 'DELETE' ? ' tombstone' : ' version'}</option></select> : row.action === 'IDENTICAL' ? 'No change' : 'Create incoming record'}</td></tr>;
  })}</tbody></table></div> : <Empty title="No records in this transfer.">Only workspace metadata is available to adopt, if permitted.</Empty>}<Pagination count={preview.rows.length} page={safePage} setPage={setPage} /><div className="import-actions inset"><p className="help-text">{remaining ? `${remaining} conflict/deletion choices still required (across all pages).` : 'All required choices have been made.'} Import validates the complete chosen state and saves all records together, or none.</p><label className="check confirmation"><input type="checkbox" checked={confirmed} disabled={Boolean(busy) || remaining > 0 || blocked} onChange={e => setConfirmed(e.target.checked)} />I have reviewed the changes, including every deletion, and want to import this file.</label><SubmitButton busy={busy === 'import'} disabled={Boolean(busy) || remaining > 0 || blocked || !confirmed}>Import selected state</SubmitButton></div></form></section>}<div className="privacy-note"><ShieldCheck size={21} /><div><strong>Good backups are good business.</strong><p>Store exports securely. They contain private financial records. Re-importing an identical file is a no-op; missing records are never treated as deletions.</p></div></div></>;
}
