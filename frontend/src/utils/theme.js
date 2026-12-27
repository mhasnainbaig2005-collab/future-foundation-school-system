import { useEffect, useState } from 'react';
import '../styles/dark.css';

// Light, dark, or "system" (follow the device). Saved on this device, applied before the first screen is drawn.
const KEY = 'ffss_theme';
const listeners = new Set();
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export const getPreference = () => {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
};
export const isDark = (pref = getPreference()) => pref === 'dark' || (pref === 'system' && !!media && media.matches);

export function applyTheme(pref = getPreference()) {
  const dark = isDark(pref);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function setPreference(pref) {
  try { if (pref === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, pref); } catch { /* storage unavailable, the choice just isn't remembered */ }
  applyTheme(pref);
  listeners.forEach((f) => f(pref));
}

if (typeof window !== 'undefined') {
  applyTheme();
  // follow the device when it switches between day and night, but only while set to "system"
  if (media && media.addEventListener) media.addEventListener('change', () => { if (getPreference() === 'system') applyTheme(); });
  // keep other open tabs in step
  window.addEventListener('storage', (e) => { if (e.key === KEY) { applyTheme(); listeners.forEach((f) => f(getPreference())); } });
}

export function useTheme() {
  const [pref, setPref] = useState(getPreference);
  useEffect(() => { listeners.add(setPref); return () => listeners.delete(setPref); }, []);
  return [pref, setPreference];
}
