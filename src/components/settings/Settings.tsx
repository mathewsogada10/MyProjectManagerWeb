import { useId, useState, type FormEvent } from 'react';
import { Building2, Laptop, Moon, Palette, Sun } from 'lucide-react';
import type { Snapshot, Theme } from '../../models';
import { save } from '../../services/api';
import { currencyDigits } from '../../utilities/finance';
import { ErrorNotice, Field, SubmitButton } from '../shared/UI';
import { Categories } from './Categories';
import { RecoverySettings } from './RecoverySettings';

export function Settings({ snapshot, changed, theme, setTheme }: { snapshot: Snapshot; changed: () => void; theme: Theme; setTheme: (theme: Theme) => void }) {
  const themeId = useId();
  const [name, setName] = useState(snapshot.workspace.name);
  const [currency, setCurrency] = useState(snapshot.workspace.currency);
  const [timezone, setTimezone] = useState(snapshot.workspace.timezone);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setNotice(''); setBusy(true);
    try {
      if (!name.trim()) throw new Error('Enter a workspace name.');
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Use a three-letter ISO currency code.');
      currencyDigits(currency);
      new Intl.DateTimeFormat('en', { timeZone: timezone }).format();
      await save('/workspace', { name: name.trim(), currency, timezone }, true);
      changed(); setNotice('Workspace settings saved.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Settings could not be saved.'); }
    finally { setBusy(false); }
  }
  return <><div className="section-heading"><div><span className="eyebrow">A WORKSPACE THAT FEELS LIKE YOURS</span><h2>The little details</h2><p>Make yourself comfortable. Keep your records consistent.</p></div></div><section className="panel settings-panel"><div className="panel-heading"><div><h3><Palette size={20} aria-hidden="true" />Appearance</h3><p>A little easier on the eyes, however you work.</p></div></div><fieldset className="theme-picker"><legend className="sr-only">Color theme</legend>{([{ value: 'system', label: 'System', Icon: Laptop }, { value: 'light', label: 'Light', Icon: Sun }, { value: 'dark', label: 'Dark', Icon: Moon }] as const).map(({ value, label, Icon }) => <label key={value} className={theme === value ? 'selected' : ''}><input aria-labelledby={`${themeId}-${value}-name`} aria-describedby={`${themeId}-${value}-hint`} type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} /><Icon size={24} aria-hidden="true" /><strong id={`${themeId}-${value}-name`}>{label}</strong><small id={`${themeId}-${value}-hint`}>{value === 'system' ? 'Follow your device' : value === 'light' ? 'Fresh & bright' : 'Quiet & focused'}</small></label>)}</fieldset></section><section className="panel settings-panel"><div className="panel-heading"><div><h3><Building2 size={20} aria-hidden="true" />Workspace</h3><p>One workspace, one currency, a consistent point of view.</p></div></div><form className="form-stack inset workspace-form" onSubmit={submit}><ErrorNotice message={error} />{notice && <p className="notice success" role="status">{notice}</p>}<fieldset disabled={busy}><Field label="Workspace name"><input required maxLength={200} value={name} onChange={e => setName(e.target.value)} /></Field><div className="form-grid"><Field label="Currency (ISO)" hint="Currency is permanently locked once any financial entry exists, even after deletion."><input required pattern="[A-Z]{3}" maxLength={3} disabled={snapshot.transactions.length > 0} value={currency} onChange={e => setCurrency(e.target.value.toUpperCase())} /></Field><Field label="IANA timezone" hint="Used to evaluate today, project lifecycle, and future dates."><input required value={timezone} onChange={e => setTimezone(e.target.value)} placeholder="Africa/Nairobi" /></Field></div></fieldset><div><SubmitButton busy={busy}>Save workspace</SubmitButton></div></form></section><RecoverySettings /><Categories snapshot={snapshot} changed={changed} /></>;
}
