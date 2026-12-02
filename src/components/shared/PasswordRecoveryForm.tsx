import { useState, type FormEvent } from 'react';
import { save } from '../../services/api';
import { validateNewPassword } from '../../utilities/passwords';
import { ErrorNotice, Field, SubmitButton } from './UI';

export function PasswordRecoveryForm({ initialUsername, done, cancel }: { initialUsername: string; done: () => Promise<void>; cancel: () => void }) {
  const [username, setUsername] = useState(initialUsername);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      validateNewPassword(password, confirmation);
      await save('/auth/recover', { username: username.trim(), recoveryCode: code.trim(), newPassword: password });
      setCode(''); setPassword(''); setConfirmation(''); setComplete(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Password recovery failed.'); }
    finally { setBusy(false); }
  }
  async function finish() {
    setError(''); setBusy(true);
    try { await done(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to refresh your session. Refresh this page to sign in.'); }
    finally { setBusy(false); }
  }
  if (complete) return <div className="form-stack"><p className="notice success" role="status">Password reset. Your used code has been consumed and existing sessions have been signed out.</p><ErrorNotice message={error} /><button className="button primary" type="button" disabled={busy} onClick={() => void finish()}>Continue to sign in</button></div>;
  return <form className="form-stack" onSubmit={submit}>
    <p>Use one of your saved recovery codes. Your financial records will not change. If you have no codes, ask the server administrator to use the password-reset command.</p>
    <ErrorNotice message={error} />
    <fieldset disabled={busy}>
      <Field label="Username"><input required maxLength={100} autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} /></Field>
      <Field label="Recovery code" hint="Enter one unused code from the set you saved at setup or in Settings."><input required maxLength={128} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={event => setCode(event.target.value)} /></Field>
      <Field label="New password" hint="At least 12 characters and at most 72 UTF-8 bytes."><input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></Field>
      <Field label="Confirm new password"><input required type="password" maxLength={72} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></Field>
    </fieldset>
    <SubmitButton busy={busy}>Reset password</SubmitButton>
    <button className="text-button" type="button" disabled={busy} onClick={cancel}>Back to sign in</button>
  </form>;
}
