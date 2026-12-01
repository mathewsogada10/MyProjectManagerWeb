import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Field } from './UI';

it('gives selects exact native labels that exclude all option text and keeps help as a description', () => {
  render(<Field label="Project type" hint="Choose the kind of venture."><select defaultValue="CROP"><option value="CROP">Crop farming</option><option value="EQUIPMENT_SERVICES">Equipment services</option></select></Field>);
  const select = screen.getByRole('combobox', { name: 'Project type' }) as HTMLSelectElement;
  expect(screen.getByLabelText('Project type', { exact: true })).toBe(select);
  expect(select.labels?.[0]).toHaveTextContent(/^Project type$/);
  expect(select.labels?.[0].htmlFor).toBe(select.id);
  expect(select).toHaveAccessibleDescription('Choose the kind of venture.');
});

it('uniquely associates text controls, preserves existing IDs, and combines help descriptions', () => {
  render(<><span id="existing-help">Previously described.</span><Field label="Entry title"><input /></Field><Field label="Notes" hint="Optional notes."><textarea id="notes" aria-describedby="existing-help" /></Field></>);
  const title = screen.getByLabelText('Entry title', { exact: true });
  const notes = screen.getByLabelText('Notes', { exact: true });
  expect(title.id).not.toBe(notes.id);
  expect(notes.id).toBe('notes');
  expect(notes).toHaveAccessibleDescription('Previously described. Optional notes.');
});
