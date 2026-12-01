import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Leaf, LockKeyhole } from 'lucide-react';
import type { Session } from '../../models';
import { api, fetchSession, save } from '../../services/api';
import { currencyDigits } from '../../utilities/finance';
import { ErrorNotice, Field, SubmitButton } from './UI';

export function Auth({ session, authenticated }: { session: Session; authenticated: (session: Session) => void }) {
  const setup = session.setupRequired;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('KES');
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      if (setup) {
        if (password !== confirmation) throw new Error('The passwords do not match.');
        if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Use a three-letter ISO currency code.');
        currencyDigits(currency);
        new Intl.DateTimeFormat('en', { timeZone: timezone }).format();
        await save('/setup', { username: username.trim(), password, name: name.trim(), currency, timezone });
        setNotice('Your workspace is ready. Sign in with your new owner account.');
        setPassword(''); setConfirmation('');
      } else {
        await api('/auth/login', { method: 'POST', body: new URLSearchParams({ username: username.trim(), password }) });
        setPassword('');
      }
      authenticated(await fetchSession());
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-layout"><section className="auth-story"><a className="brand" href="#"><span className="brand-mark"><Leaf size={24} /></span>fieldwork<span className="brand-dot">.</span></a><div><span className="eyebrow">A LITTLE CLARITY. A LOT OF POSSIBILITY.</span><h1>Your hard work.<br />A clearer picture.</h1><p>Bring every project, payment, and possibility into one calm, connected workspace.</p><div className="auth-points"><span>01 <b>Track what matters</b></span><span>02 <b>Know where you stand</b></span><span>03 <b>Plan your next move</b></span></div></div><small>PROJECT FINANCE, THOUGHTFULLY ORGANIZED <ArrowUpRight size={16} /></small></section><section className="auth-form"><div className="auth-card"><span className="auth-lock"><LockKeyhole size={22} /></span><span className="eyebrow">{setup ? 'A FRESH START' : 'YOUR WORKSPACE AWAITS'}</span><h2>{setup ? 'Make yourself at home.' : 'Welcome back.'}</h2><p>{setup ? 'Create the single owner account for this installation.' : 'Sign in to see how your projects are doing.'}</p>{notice && <div className="notice success" role="status">{notice}</div>}<ErrorNotice message={error} /><form onSubmit={submit} className="form-stack"><fieldset disabled={busy}><Field label="Username"><input required autoComplete="username" maxLength={200} value={username} onChange={e => setUsername(e.target.value)} /></Field><Field label="Password" hint={setup ? 'At least 12 characters. Store it somewhere safe.' : undefined}><input required minLength={setup ? 12 : undefined} type="password" autoComplete={setup ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></Field>{setup && <><Field label="Confirm password"><input required type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></Field><Field label="Workspace name"><input required maxLength={200} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Green Valley Ventures" /></Field><div className="form-grid"><Field label="Currency (ISO)"><input required pattern="[A-Z]{3}" maxLength={3} value={currency} onChange={e => setCurrency(e.target.value.toUpperCase())} /></Field><Field label="IANA timezone"><input required value={timezone} onChange={e => setTimezone(e.target.value)} placeholder="Africa/Nairobi" /></Field></div></>}</fieldset><SubmitButton busy={busy}>{setup ? 'Create workspace' : 'Sign in'}<ArrowUpRight size={17} aria-hidden="true" /></SubmitButton></form><small className="auth-private"><LockKeyhole size={13} aria-hidden="true" /> Private records. One owner. Your business.</small></div></section></main>;
}
