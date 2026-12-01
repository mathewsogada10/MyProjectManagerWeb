import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useTheme } from './useTheme';

it('follows device changes in System mode but keeps an explicit Light override', () => {
  localStorage.removeItem('fieldwork-theme');
  let dark = false;
  let changed = () => {};
  const remove = vi.fn();
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
    get matches() { return dark; }, media: '(prefers-color-scheme: dark)', onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(), removeEventListener: remove,
    addEventListener: (_type: string, callback: EventListenerOrEventListenerObject) => { changed = callback as () => void; },
  }));
  const { result, unmount } = renderHook(() => useTheme());
  expect(document.documentElement.dataset.theme).toBe('light');
  act(() => { dark = true; changed(); });
  expect(document.documentElement.dataset.theme).toBe('dark');
  act(() => result.current.setTheme('light'));
  expect(document.documentElement.dataset.theme).toBe('light');
  act(() => changed());
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(localStorage.getItem('fieldwork-theme')).toBe('light');
  unmount(); expect(remove).toHaveBeenCalled();
  localStorage.removeItem('fieldwork-theme');
});
