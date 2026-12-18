import { useState } from 'react';

/** Light or dark (decision 19). Light is the default. */
export type Mode = 'light' | 'dark';

/** Where the choice is kept. index.html reads the same key before the first paint. */
export const MODE_STORAGE_KEY = 'accountable.mode';

/** The saved mode: light unless dark was saved, and light if storage can't be read. */
export function readSavedMode(): Mode {
  try {
    return localStorage.getItem(MODE_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Saves the mode. Blocked storage is ignored: the mode then lasts for this visit only. */
export function saveMode(mode: Mode) {
  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // Nothing to do: the page still switches.
  }
}

/** Shows the mode: dark sets `data-theme="dark"` on <html>, which tokens.css reads. */
export function applyMode(mode: Mode) {
  if (mode === 'dark') document.documentElement.dataset.theme = 'dark';
  else delete document.documentElement.dataset.theme;
}

/** The current mode and a function that switches to the other one, shows it and saves it. */
export function useMode() {
  const [mode, setMode] = useState<Mode>(readSavedMode);
  const toggleMode = () => {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    applyMode(next);
    saveMode(next);
    setMode(next);
  };
  return { mode, toggleMode };
}
