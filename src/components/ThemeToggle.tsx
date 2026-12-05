'use client';

// A round sun/moon button that switches between the light and dark themes. Shown in the home page
// header and as a floating button on every other page.

import { Moon, Sun } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTheme } from './ThemeProvider';

export default function ThemeToggle({ floating = false }: { floating?: boolean }) {
  const { theme, toggleDark } = useTheme();
  const dark = theme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" onClick={toggleDark} className={`theme-toggle${floating ? ' theme-toggle-floating' : ''}`} aria-label={label} title={label} aria-pressed={dark}>
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

/** The floating button for every page except the home page, which has it in its header. */
export function FloatingThemeToggle() {
  const pathname = usePathname();
  if (pathname === '/') return null;
  return <ThemeToggle floating />;
}
