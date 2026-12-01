import { useState, type FormEvent } from 'react';
import type { EntryType, Snapshot, Transaction } from '../../models';
import { save } from '../../services/api';
import { currencyDigits, money, outsidePeriod, serviceAmount, today, validatePositive } from '../../utilities/finance';
import { ErrorNotice, Field, Modal, SubmitButton } from '../shared/UI';

export function EntryForm({ snapshot, entry, initialType = 'REVENUE', close, saved }: { snapshot: Snapshot; entry?: Transaction; initialType?: EntryType; close: () => void; saved: () => void }) {
  const [type, setType] = useState<EntryType>(entry?.type ?? initialType);
  const [projectId, setProject] = useState(entry?.projectId ?? '');
  const [categoryId, setCategory] = useState(entry?.categoryId ?? '');
  const [date, setDate] = useState(entry?.transactionDate ?? today(snapshot.workspace.timezone));
  const [title, setTitle] = useState(entry?.title ?? '');
  const [amount, setAmount] = useState(entry?.amount ?? '');
  const [reference, setReference] = useState(entry?.reference ?? '');
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [calculated, setCalculated] = useState(Boolean(entry?.quantity));
  const [quantity, setQuantity] = useState(entry?.quantity ?? '');
  const [unitRate, setRate] = useState(entry?.unitRate ?? '');
  const [unit, setUnit] = useState<NonNullable<Transaction['unit']>>(entry?.unit ?? 'ACRE');
  const [confirmCash, setConfirmCash] = useState(false);
  const [confirmOutside, setConfirmOutside] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { currency, timezone } = snapshot.workspace;
  const project = snapshot.projects.find(p => p.recordId === projectId);
  const isService = project?.projectType === 'EQUIPMENT_SERVICES' && type === 'REVENUE';
  const useCalculation = isService && calculated;
  const outside = project && outsidePeriod(date, project);
  let calculatedAmount = '', calculationError = '';
  if (useCalculation && quantity && unitRate) {
    try { calculatedAmount = serviceAmount(quantity, unitRate, currency); }
    catch (failure) { calculationError = failure instanceof Error ? failure.message : 'Invalid quantity or rate.'; }
  }
  const categories = snapshot.categories.filter(c => c.entryType === type && (c.active || c.recordId === entry?.categoryId));
  const projects = snapshot.projects.filter(p => !p.archivedAt || p.recordId === entry?.projectId);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      if (!title.trim()) throw new Error('Enter an entry title.');
      if (!project) throw new Error('Choose a project.');
      if (date > today(timezone)) throw new Error('Future transactions are not allowed. Record only money already received or paid.');
      if (!confirmCash) throw new Error('Confirm that money has actually been received or paid.');
      if (outside && !confirmOutside) throw new Error('Confirm this entry is outside the project operating period.');
      const finalAmount = useCalculation ? serviceAmount(quantity, unitRate, currency) : amount;
      validatePositive(finalAmount, currencyDigits(currency));
      if (!categories.some(c => c.recordId === categoryId)) throw new Error('Choose a matching category.');
      await save(`/transactions${entry ? `/${entry.recordId}` : ''}`, {
        ...entry, projectId, type, transactionDate: date, title: title.trim(), categoryId, amount: finalAmount, currency,
        reference: reference.trim() || null, notes: notes.trim() || null,
        quantity: useCalculation ? quantity : null, unit: useCalculation ? unit : null, unitRate: useCalculation ? unitRate : null,
        confirmOutsidePeriod: Boolean(outside && confirmOutside),
      }, Boolean(entry));
      saved(); close();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Entry could not be saved.'); }
    finally { setBusy(false); }
  }
  return <Modal title={entry ? 'Edit financial entry' : 'Record a little progress'} close={() => { if (!busy) close(); }}><form className="form-stack" onSubmit={submit}><ErrorNotice message={error} /><fieldset disabled={busy}><div className="form-grid"><Field label="Entry type"><select value={type} onChange={e => { setType(e.target.value as EntryType); setCategory(''); setConfirmCash(false); }}><option value="REVENUE">Revenue · money received</option><option value="EXPENSE">Expense · money paid</option></select></Field><Field label="Transaction date"><input required type="date" max={today(timezone)} value={date} onChange={e => { setDate(e.target.value); setConfirmOutside(false); }} /></Field></div><Field label="Project"><select required value={projectId} onChange={e => { setProject(e.target.value); setConfirmOutside(false); }}><option value="">Choose a project</option>{projects.map(p => <option key={p.recordId} value={p.recordId}>{p.title}{p.archivedAt ? ' (archived · existing entry)' : ''}</option>)}</select></Field>{!projects.length && <div className="notice warning">Create an unarchived project before recording money.</div>}{project?.transportRecordingBasis && <div className="notice info">This project records {project.transportRecordingBasis === 'GROSS_FARES' ? 'gross fares' : 'owner remittances'}. Never record the same money on both bases.</div>}<Field label="Entry title"><input required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} placeholder={type === 'REVENUE' ? 'e.g. Maize harvest sale' : 'e.g. Seeds and supplies'} /></Field><Field label="Category"><select required value={categoryId} onChange={e => setCategory(e.target.value)}><option value="">Choose a category</option>{categories.map(c => <option key={c.recordId} value={c.recordId}>{c.name}{!c.active ? ' (inactive · existing category)' : ''}</option>)}</select></Field>{!categories.length && <div className="notice warning">Add an active {type.toLowerCase()} category in Settings first.</div>}{isService && <label className="check"><input type="checkbox" checked={calculated} onChange={e => setCalculated(e.target.checked)} />Calculate service revenue from quantity × unit rate</label>}{useCalculation ? <div className="calculation-box"><div className="form-grid thirds"><Field label="Quantity"><input required inputMode="decimal" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="0.0000" /></Field><Field label="Unit"><select value={unit} onChange={e => setUnit(e.target.value as typeof unit)}><option value="ACRE">Acre</option><option value="HOUR">Hour</option><option value="JOB">Job</option></select></Field><Field label={`Rate (${currency})`}><input required inputMode="decimal" value={unitRate} onChange={e => setRate(e.target.value)} /></Field></div><div className="calculated-total" role="status">{calculationError || (calculatedAmount ? `Total: ${money(calculatedAmount, currency)}` : 'Enter quantity and rate to calculate the total.')}</div><small>Rounded half up to {currencyDigits(currency)} currency decimal places.</small></div> : <Field label={`Amount (${currency})`} hint={`Positive cash amount, at most ${currencyDigits(currency)} decimal places.`}><input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" /></Field>}<Field label="Reference (optional)"><input maxLength={200} value={reference} onChange={e => setReference(e.target.value)} /></Field><Field label="Notes (optional)"><textarea maxLength={4000} rows={3} value={notes} onChange={e => setNotes(e.target.value)} /></Field>{outside && <div className="notice warning block"><p>This date is outside the project’s operating period ({project?.startDate} – {project?.endDate || 'open-ended'}). This cash flow will still be included on its actual transaction date.</p><label className="check"><input required type="checkbox" checked={confirmOutside} onChange={e => setConfirmOutside(e.target.checked)} />I confirm the out-of-period date is correct.</label></div>}<label className="check confirmation"><input required type="checkbox" checked={confirmCash} onChange={e => setConfirmCash(e.target.checked)} />I confirm this money has actually been {type === 'REVENUE' ? 'received' : 'paid'}. This is not a forecast or an unpaid invoice.</label></fieldset><div className="modal-actions"><button className="button" type="button" disabled={busy} onClick={close}>Cancel</button><SubmitButton busy={busy} disabled={!projects.length || !categories.length || Boolean(calculationError)}>{entry ? 'Save entry' : `Record ${type.toLowerCase()}`}</SubmitButton></div></form></Modal>;
}
