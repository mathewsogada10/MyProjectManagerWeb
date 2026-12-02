export function validateNewPassword(password: string, confirmation: string): void {
  if (password !== confirmation) throw new Error('The passwords do not match.');
  if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
    throw new Error('Use at least 12 characters and at most 72 UTF-8 bytes for your password.');
  }
}
