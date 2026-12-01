import { useEffect, useState } from 'react';
import type { Theme } from '../models';

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try { const saved = localStorage.getItem('fieldwork-theme'); return saved === 'light' || saved === 'dark' ? saved : 'system'; }
    catch { return 'system'; }
  });
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? media.matches ? 'dark' : 'light' : theme; };
    apply();
    media.addEventListener('change', apply);
    try { localStorage.setItem('fieldwork-theme', theme); } catch { /* Theme remains usable when storage is disabled. */ }
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return { theme, setTheme };
}
