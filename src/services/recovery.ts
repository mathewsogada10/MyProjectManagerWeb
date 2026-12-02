import type { RecoveryCodeSet } from '../models';
import { save } from './api';

export async function issueRecoveryCodes(path: '/setup' | '/auth/recovery-codes', body: unknown): Promise<RecoveryCodeSet> {
  const result = await save<unknown>(path, body);
  if (!result || typeof result !== 'object' || !('username' in result) || typeof result.username !== 'string'
    || !('codes' in result) || !Array.isArray(result.codes) || result.codes.length !== 8
    || !result.codes.every((code: unknown) => typeof code === 'string' && /^[A-F0-9]{8}(?:-[A-F0-9]{8}){3}$/.test(code))) {
    throw new Error('Recovery codes were not received. Refresh, sign in, and generate a new set in Settings.');
  }
  return { username: result.username, codes: result.codes };
}
