import { useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import type { RecoveryCodeSet } from '../../models';
import { ErrorNotice } from './UI';
import './RecoveryCodesDisplay.css';

export function RecoveryCodesDisplay({ codeSet, done, busy = false }: { codeSet: RecoveryCodeSet; done: () => void; busy?: boolean }) {
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  function download() {
    setError('');
    try {
      const contents = `Manage project - recovery codes\nServer: ${window.location.origin}\nUsername: ${codeSet.username}\n\n${codeSet.codes.join('\n')}\n\nKeep this file private and separate from your device. Each code can reset your password once. Generating new codes invalidates this entire set.\n`;
      const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'manage-project-recovery-codes.txt';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure instanceof Error ? `Download failed: ${failure.message}. Copy the codes instead.` : 'Download failed. Copy the codes instead.');
    }
  }
  return <section className="recovery-codes" aria-label="Save recovery codes">
    <h3><ShieldCheck size={20} aria-hidden="true" />Save your recovery codes</h3>
    <p>These codes are shown only now. Keep them private in a password manager or a safe offline location, separate from this device. Anyone with one can reset your password.</p>
    <p><strong>Username:</strong> {codeSet.username}</p>
    <ul className="recovery-code-list" aria-label="Recovery codes">{codeSet.codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
    <p>Each code works once. Generating another set invalidates every code in this set. Financial exports do not include recovery codes.</p>
    <ErrorNotice message={error} />
    <button className="button secondary" type="button" onClick={download}><Download size={17} aria-hidden="true" />Download recovery codes</button>
    <label className="recovery-acknowledgement"><input type="checkbox" checked={saved} onChange={event => setSaved(event.target.checked)} />I have saved my recovery codes somewhere safe.</label>
    <button className="button primary" type="button" disabled={!saved || busy} onClick={done}>{busy ? 'Please wait...' : 'Continue'}</button>
  </section>;
}
