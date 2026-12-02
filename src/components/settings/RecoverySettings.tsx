import { useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useResource } from '../../hooks/useResource';
import type { RecoveryCodeSet } from '../../models';
import { issueRecoveryCodes } from '../../services/recovery';
import { RecoveryCodesDisplay } from '../shared/RecoveryCodesDisplay';
import { ErrorNotice, Field, Loading, SubmitButton } from '../shared/UI';

export function RecoverySettings() {
  const status = useResource<{ remainingCodes: number }>('/auth/recovery-codes');
  const [password, setPassword] = useState('');
  const [codes, setCodes] = useState<RecoveryCodeSet | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try { setCodes(await issueRecoveryCodes('/auth/recovery-codes', { currentPassword: password })); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Recovery codes could not be generated.'); }
    finally { setPassword(''); setBusy(false); }
  }
  return <section className="panel settings-panel recovery-settings" aria-label="Account recovery">
    <div className="panel-heading"><div><h3><ShieldCheck size={20} aria-hidden="true" />Account recovery</h3><p>A safe way back into your workspace if you forget your password.</p></div></div>
    {codes ? <RecoveryCodesDisplay codeSet={codes} done={() => { setCodes(null); status.reload(); }} /> : <form className="form-stack inset" onSubmit={submit}>
      {status.loading ? <Loading label="Checking recovery codes..." /> : status.error ? <ErrorNotice message={status.error} retry={status.reload} /> : !status.data || !Number.isInteger(status.data.remainingCodes) || status.data.remainingCodes < 0 ? <ErrorNotice message="Recovery-code status is unavailable. Try again or refresh this page." retry={status.reload} /> : <p role="status">{status.data.remainingCodes === 0 ? 'You have no recovery codes. Generate and save a set now.' : `${status.data.remainingCodes} unused recovery codes remaining.`}</p>}
      <p>Confirm your current password to generate eight new one-time codes. <strong>This immediately invalidates all existing recovery codes.</strong> Download or copy the new set before leaving this page.</p>
      <ErrorNotice message={error} />
      <fieldset disabled={busy}><Field label="Current password"><input required type="password" maxLength={72} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></Field></fieldset>
      <div><SubmitButton busy={busy}>Generate new recovery codes</SubmitButton></div>
    </form>}
  </section>;
}
