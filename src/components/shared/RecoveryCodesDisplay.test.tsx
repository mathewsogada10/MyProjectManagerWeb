import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { recoveryCodeSet } from '../../test/recoveryFixtures';
import { RecoveryCodesDisplay } from './RecoveryCodesDisplay';

it('downloads a private local text file containing the username, server and all codes', async () => {
  const user = userEvent.setup();
  const create = vi.fn().mockReturnValue('blob:test-recovery-download');
  vi.stubGlobal('URL', class extends URL { static createObjectURL = create; static revokeObjectURL = vi.fn(); });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  try {
    render(<RecoveryCodesDisplay codeSet={recoveryCodeSet} done={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Download recovery codes' }));
    const blob = create.mock.calls[0][0] as Blob;
    const contents = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(contents).toContain(recoveryCodeSet.username);
    expect(contents).toContain(window.location.origin);
    for (const code of recoveryCodeSet.codes) expect(contents).toContain(code);
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  } finally { click.mockRestore(); }
});

it('keeps codes available to copy and shows an explicit error if download fails', async () => {
  const user = userEvent.setup();
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => { throw new Error('Storage unavailable'); }); });
  render(<RecoveryCodesDisplay codeSet={recoveryCodeSet} done={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Download recovery codes' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Copy the codes instead');
  expect(screen.getByText(recoveryCodeSet.codes[0])).toBeVisible();
});
