// Active setlist (the one the "+" buttons add to), per device in localStorage.

import { useCallback, useSyncExternalStore } from 'react';
import type { Setlist, SetlistItem } from '../../lib/backend';
import { useData } from '../../data/useData';

const STORAGE_KEY = 'enektar.activeSetlist';
const subscribers = new Set<() => void>();
/** Used when localStorage is unavailable, so the choice still works for this session. */
let memoryValue: string | null = null;

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return memoryValue;
  }
}

function write(id: string | null) {
  memoryValue = id;
  try {
    if (id === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // storage unavailable; keep the in-memory value
  }
  subscribers.forEach((cb) => cb());
}

function onStorage(e: StorageEvent) {
  if (e.key === null || e.key === STORAGE_KEY) subscribers.forEach((cb) => cb());
}

function subscribe(cb: () => void) {
  subscribers.add(cb);
  if (subscribers.size === 1) window.addEventListener('storage', onStorage);
  return () => {
    subscribers.delete(cb);
    if (subscribers.size === 0) window.removeEventListener('storage', onStorage);
  };
}

/**
 * Returns the active setlist id (null when none is chosen or the stored id is not among
 * the loaded setlists) and a setter. Shared by all components on the page.
 */
export function useActiveSetlist(): [string | null, (id: string | null) => void] {
  const { setlists } = useData();
  const stored = useSyncExternalStore(subscribe, read, () => null);
  const id = stored !== null && setlists.some((s) => s.id === stored) ? stored : null;
  const set = useCallback((next: string | null) => write(next), []);
  return [id, set];
}

/** New items for `setlist`: the song appended (transpose 0) if absent, otherwise removed. */
export function toggleSongInSetlist(setlist: Setlist, songId: string): SetlistItem[] {
  if (setlist.items.some((i) => i.songId === songId)) {
    return setlist.items.filter((i) => i.songId !== songId).map((i) => ({ ...i }));
  }
  return [...setlist.items.map((i) => ({ ...i })), { songId, transpose: 0 }];
}
