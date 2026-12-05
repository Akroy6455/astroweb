"use client";

// Site theme: 'default' (light parchment), 'dark' (night sky with stars) or 'skeuomorphic'
// (neumorphic light). The choice is kept in localStorage ('astro_theme') and set on <html> as
// data-theme. THEME_INIT_SCRIPT runs in <head> before the page paints, so a saved dark theme never
// flashes light first.

import React, { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react';

export type Theme = 'default' | 'dark' | 'skeuomorphic';
export const THEMES: { id: Theme; label: string }[] = [
  { id: 'default', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'skeuomorphic', label: 'Neumorphic' },
];

const STORAGE_KEY = 'astro_theme';
const THEME_COLOR: Record<Theme, string> = { default: '#FCFBF8', dark: '#0b0a17', skeuomorphic: '#f0f0f3' };

/** Inline <head> script: applies the saved theme before first paint. */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem('${STORAGE_KEY}');if(t==='dark'||t==='skeuomorphic'){document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t==='dark'?'dark':'light'}}catch(e){}`;

const isTheme = (v: unknown): v is Theme => v === 'default' || v === 'dark' || v === 'skeuomorphic';

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'default') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = THEME_COLOR[theme];
}

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /** Light <-> dark (from neumorphic it goes to dark). */
  toggleDark: () => void;
  /** Kept for older callers: cycles through the themes. */
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'default',
  setTheme: () => {},
  toggleDark: () => {},
  toggleTheme: () => {},
});

// The theme lives on <html data-theme>; React reads it from there (set first by the head script).
const readTheme = (): Theme => {
  const t = document.documentElement.getAttribute('data-theme');
  return isTheme(t) ? t : 'default';
};
function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => obs.disconnect();
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'default' as Theme);

  useEffect(() => {
    // Sets the browser bar colour for the saved theme
    applyTheme(readTheme());
  }, []);

  const setTheme = useCallback((next: Theme) => {
    // A short cross-fade between themes (skipped for people who prefer less motion)
    const root = document.documentElement;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-fading');
      window.setTimeout(() => root.classList.remove('theme-fading'), 450);
    }
    applyTheme(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked */ }
  }, []);

  const toggleDark = useCallback(() => setTheme(theme === 'dark' ? 'default' : 'dark'), [theme, setTheme]);
  const toggleTheme = useCallback(() => {
    const i = THEMES.findIndex((t) => t.id === theme);
    setTheme(THEMES[(i + 1) % THEMES.length].id);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
