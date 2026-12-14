import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'pv.theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

/** The explicit choice if the user made one, otherwise the OS setting. */
export function currentTheme(): Theme {
  return saved() ?? (media().matches ? 'dark' : 'light');
}

function apply() {
  const t = currentTheme();
  document.documentElement.classList.toggle('dark', t === 'dark');
  document.documentElement.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#020617' : '#0f766e');
  listeners.forEach((l) => l());
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* ignore */
  }
  apply();
}

// Follow OS changes until the user picks a theme explicitly.
media().addEventListener('change', () => !saved() && apply());
apply();

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    currentTheme,
  );
}
