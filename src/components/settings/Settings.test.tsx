import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Settings } from './Settings';
import { snapshot } from '../../test/fixtures';

it('names theme radios exactly and exposes helper text as descriptions instead of label text', async () => {
  const user = userEvent.setup(), setTheme = vi.fn();
  render(<Settings snapshot={snapshot} changed={vi.fn()} theme="system" setTheme={setTheme} />);
  const system = screen.getByRole('radio', { name: 'System' });
  expect(system).toBeChecked();
  expect(system).toHaveAccessibleDescription('Follow your device');
  expect(screen.getByLabelText('Light', { exact: true })).toHaveAccessibleDescription('Fresh & bright');
  await user.click(screen.getByLabelText('Dark', { exact: true }));
  expect(setTheme).toHaveBeenCalledWith('dark');
});
