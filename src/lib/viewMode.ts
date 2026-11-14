import { useCallback, useSyncExternalStore } from 'react';

export type ViewMode = 'enekes' | 'gitaros';

const STORAGE_KEY = 'enektar.viewMode';
const DEFAULT_MODE: ViewMode = 'enekes';
const subscribers = new Set<() => void>();

function readMode(): ViewMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'gitaros' || v === 'enekes' ? v : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

let current: ViewMode = readMode();

function subscribe(cb: () => void) {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}

function setMode(mode: ViewMode) {
  current = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // storage unavailable; keep in-memory value
  }
  subscribers.forEach((cb) => cb());
}

export function useViewMode(): [ViewMode, (m: ViewMode) => void] {
  const mode = useSyncExternalStore(subscribe, () => current, () => DEFAULT_MODE);
  const set = useCallback((m: ViewMode) => setMode(m), []);
  return [mode, set];
}
