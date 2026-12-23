'use client';

import { useState, useEffect } from 'react';

export default function ThemeToggleButton() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
    setMounted(true);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('notebook-theme', next ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="theme-toggle"
      title="Toggle theme"
      aria-label={mounted ? (dark ? 'Switch to light mode' : 'Switch to dark mode') : 'Toggle theme'}
    >
      <span className={`nf ${dark ? 'nf-md-weather_sunny' : 'nf-md-weather_night'}`} aria-hidden="true" />
    </button>
  );
}
