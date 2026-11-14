import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { backend, BackendError } from '../lib/backend';
import type { Setlist, SetlistInput, SetlistItem, Song, SongFiles, SongInput, Tag } from '../lib/backend';
import { DataContext } from './dataContext';
import type { DataState } from './dataContext';

const LOAD_ERROR = 'Nem sikerült betölteni az adatokat.';

function loadErrorMessage(e: unknown): string {
  return e instanceof BackendError ? e.message : LOAD_ERROR;
}

/** Loads songs, tags and setlists once and keeps them in sync with writes; read with `useData()`. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshSongs = useCallback(async () => {
    const list = await backend.listSongs();
    if (mounted.current) setSongs(list);
  }, []);
  const refreshTags = useCallback(async () => {
    const list = await backend.listTags();
    if (mounted.current) setTags(list);
  }, []);
  const refreshSetlists = useCallback(async () => {
    const list = await backend.listSetlists();
    if (mounted.current) setSetlists(list);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, t, l] = await Promise.all([backend.listSongs(), backend.listTags(), backend.listSetlists()]);
      if (!mounted.current) return;
      setSongs(s);
      setTags(t);
      setSetlists(l);
    } catch (e) {
      if (mounted.current) setError(loadErrorMessage(e));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial load; state updates happen after the awaited backend calls.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const saveSong = useCallback(
    async (input: SongInput, files: SongFiles) => {
      const saved = await backend.saveSong(input, files);
      await refreshSongs();
      return saved;
    },
    [refreshSongs],
  );

  const deleteSong = useCallback(
    async (id: string) => {
      await backend.deleteSong(id);
      await Promise.all([refreshSongs(), refreshSetlists()]);
    },
    [refreshSongs, refreshSetlists],
  );

  const createTag = useCallback(
    async (name: string) => {
      const tag = await backend.createTag(name);
      await refreshTags();
      return tag;
    },
    [refreshTags],
  );

  const saveSetlist = useCallback(
    async (input: SetlistInput) => {
      const saved = await backend.saveSetlist(input);
      await refreshSetlists();
      return saved;
    },
    [refreshSetlists],
  );

  const setSetlistItems = useCallback(
    async (id: string, items: SetlistItem[]) => {
      // Optimistic: the UI (e.g. "+" toggles) updates immediately.
      setSetlists((prev) => prev.map((s) => (s.id === id ? { ...s, items: items.map((i) => ({ ...i })) } : s)));
      try {
        await backend.setSetlistItems(id, items);
      } finally {
        // Re-sync with the backend (also reverts the optimistic change on error).
        await refreshSetlists().catch(() => undefined);
      }
    },
    [refreshSetlists],
  );

  const deleteSetlist = useCallback(
    async (id: string) => {
      await backend.deleteSetlist(id);
      await refreshSetlists();
    },
    [refreshSetlists],
  );

  const value = useMemo<DataState>(
    () => ({
      songs,
      tags,
      setlists,
      loading,
      error,
      reload,
      saveSong,
      deleteSong,
      createTag,
      saveSetlist,
      setSetlistItems,
      deleteSetlist,
    }),
    [songs, tags, setlists, loading, error, reload, saveSong, deleteSong, createTag, saveSetlist, setSetlistItems, deleteSetlist],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
