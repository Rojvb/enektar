// In-browser demo backend: no account needed.
//
// - Records (songs, tags, setlists) live in localStorage under `enektar.demo.v1`.
//   If localStorage is unavailable (private mode, blocked site data) the data is
//   kept in memory only, so the app still works for the session.
// - PDF files live in IndexedDB (db `enektar-demo`, store `files`) as
//   { type, data: ArrayBuffer } keyed by storage path.
// - `fileUrl(path)` is synchronous, so object URLs are prepared ahead of time:
//   a URL is created right when a file is saved, and `listSongs()` / `getSong()`
//   load any referenced file that has no URL yet before they resolve. Any Song
//   object a caller got from this backend therefore has its PDFs resolvable.
//   `fileUrl` returns '' for a path that is unknown, still loading, or when the
//   environment has no `URL.createObjectURL`.
// - Editor login: password `demo`, state in localStorage `enektar.demo.editor`.
//   Writes throw BackendError('forbidden') when not logged in.
// - All operations resolve without artificial delay.

import { BackendError } from './types';
import type {
  Backend,
  Setlist,
  SetlistInput,
  SetlistItem,
  Song,
  SongFiles,
  SongInput,
  Tag,
} from './types';
import { createSeedData } from './demoSeed';
import type { DemoData, StoredSetlist, StoredSong, StoredTag } from './demoSeed';

export const DEMO_STORAGE_KEY = 'enektar.demo.v1';
export const DEMO_EDITOR_KEY = 'enektar.demo.editor';
export const DEMO_PASSWORD = 'demo';
export const DEMO_IDB_NAME = 'enektar-demo';
export const DEMO_IDB_STORE = 'files';

const FILE_ERROR = 'Nem sikerült a fájl mentése.';
const NO_IDB = 'A fájlok tárolása nem érhető el ebben a böngészőben.';

// ---------------------------------------------------------------------------
// localStorage helpers (never throw)

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage unavailable or full: data stays in memory for this session.
  }
}

function loadData(): DemoData {
  const raw = readStorage(DEMO_STORAGE_KEY);
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw) as Partial<DemoData>;
      if (Array.isArray(parsed.songs) && Array.isArray(parsed.tags) && Array.isArray(parsed.setlists)) {
        return parsed as DemoData;
      }
    } catch {
      // Corrupt data: fall through to a fresh seed.
    }
  }
  const seed = createSeedData();
  writeStorage(DEMO_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

// ---------------------------------------------------------------------------
// IndexedDB file store

interface StoredFile {
  type: string;
  data: ArrayBuffer;
}

class FileStore {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      const p = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new BackendError('unknown', NO_IDB));
          return;
        }
        const req = indexedDB.open(DEMO_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(DEMO_IDB_STORE)) {
            req.result.createObjectStore(DEMO_IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(new BackendError('unknown', NO_IDB, { cause: req.error }));
      });
      // Allow a retry after a failed open.
      p.catch(() => {
        if (this.dbPromise === p) this.dbPromise = null;
      });
      this.dbPromise = p;
    }
    return this.dbPromise;
  }

  private async run<T>(
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(DEMO_IDB_STORE, mode);
      const req = fn(tx.objectStore(DEMO_IDB_STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(new BackendError('unknown', FILE_ERROR, { cause: tx.error }));
      tx.onabort = () => reject(new BackendError('unknown', FILE_ERROR, { cause: tx.error }));
    });
  }

  async put(path: string, file: StoredFile): Promise<void> {
    await this.run('readwrite', (s) => s.put(file, path));
  }

  async get(path: string): Promise<StoredFile | undefined> {
    return (await this.run('readonly', (s) => s.get(path))) as StoredFile | undefined;
  }

  async delete(path: string): Promise<void> {
    await this.run('readwrite', (s) => s.delete(path));
  }
}

function readFileBuffer(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

// ---------------------------------------------------------------------------

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function clampTranspose(n: number): number {
  const t = Math.trunc(Number.isFinite(n) ? n : 0);
  return Math.max(-11, Math.min(11, t));
}

const byName = (a: Tag, b: Tag) => a.name.localeCompare(b.name, 'hu');

function compareSetlists(a: StoredSetlist, b: StoredSetlist): number {
  // Newest date first, undated last, then newest created first.
  if (a.date !== b.date) {
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return a.date < b.date ? 1 : -1;
  }
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

export function createDemoBackend(): Backend {
  const data = loadData();
  const files = new FileStore();
  const urls = new Map<string, string>();
  const listeners = new Set<(isEditor: boolean) => void>();
  let editor = readStorage(DEMO_EDITOR_KEY) === '1';

  const persist = () => writeStorage(DEMO_STORAGE_KEY, JSON.stringify(data));

  const requireEditor = () => {
    if (!editor) throw new BackendError('forbidden');
  };

  const setEditor = (value: boolean) => {
    editor = value;
    writeStorage(DEMO_EDITOR_KEY, value ? '1' : null);
    for (const cb of [...listeners]) cb(value);
  };

  // --- object URLs --------------------------------------------------------

  const canObjectUrl = () =>
    typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';

  const setUrl = (path: string, blob: Blob) => {
    if (!canObjectUrl()) return;
    dropUrl(path);
    urls.set(path, URL.createObjectURL(blob));
  };

  function dropUrl(path: string) {
    const url = urls.get(path);
    if (url === undefined) return;
    urls.delete(path);
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
  }

  const preload = async (paths: (string | null)[]) => {
    if (!canObjectUrl()) return;
    const missing = paths.filter((p): p is string => !!p && !urls.has(p));
    await Promise.all(
      missing.map(async (path) => {
        try {
          const f = await files.get(path);
          if (f && !urls.has(path)) setUrl(path, new Blob([f.data], { type: f.type }));
        } catch {
          // Leave unresolved: fileUrl returns ''.
        }
      }),
    );
  };

  const removeFile = async (path: string) => {
    dropUrl(path);
    try {
      await files.delete(path);
    } catch {
      // Best effort: an orphaned blob is harmless.
    }
  };

  // --- mapping ------------------------------------------------------------

  const toTag = (t: StoredTag): Tag => ({ id: t.id, name: t.name });

  const toSong = (s: StoredSong): Song => ({
    id: s.id,
    title: s.title,
    tempo: s.tempo,
    key: s.key,
    notes: s.notes,
    link: s.link,
    lyricsPdfPath: s.lyricsPdfPath,
    chordsPdfPath: s.chordsPdfPath,
    chordpro: s.chordpro,
    searchText: s.searchText,
    tags: s.tagIds
      .map((id) => data.tags.find((t) => t.id === id))
      .filter((t): t is StoredTag => !!t)
      .map(toTag)
      .sort(byName),
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  });

  const toSetlist = (s: StoredSetlist): Setlist => ({
    id: s.id,
    name: s.name,
    date: s.date,
    createdAt: s.createdAt,
    items: s.items.map((i) => ({ songId: i.songId, transpose: i.transpose })),
  });

  // --- files ----------------------------------------------------------------

  /** Stores a new file if given; returns the resulting path for the song row. */
  const applyFile = async (
    songId: string,
    kind: 'lyrics' | 'chords',
    change: File | null | undefined,
    current: string | null,
    created: string[],
  ): Promise<string | null> => {
    if (change === undefined) return current;
    if (change === null) return null;
    const path = `${songId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`;
    const buffer = await readFileBuffer(change);
    await files.put(path, { type: change.type || 'application/pdf', data: buffer });
    created.push(path);
    setUrl(path, change);
    return path;
  };

  return {
    async listSongs() {
      const songs = data.songs
        .map(toSong)
        .sort((a, b) => a.title.localeCompare(b.title, 'hu'));
      await preload(songs.flatMap((s) => [s.lyricsPdfPath, s.chordsPdfPath]));
      return songs;
    },

    async getSong(id) {
      const row = data.songs.find((s) => s.id === id);
      if (!row) return null;
      const song = toSong(row);
      await preload([song.lyricsPdfPath, song.chordsPdfPath]);
      return song;
    },

    async saveSong(input: SongInput, fileChanges: SongFiles) {
      requireEditor();
      const title = input.title.trim();
      if (!title) throw new BackendError('invalid', 'A cím megadása kötelező.');
      if (input.tempo !== 'gyors' && input.tempo !== 'lassu') {
        throw new BackendError('invalid', 'Érvénytelen tempó.');
      }
      const existing = input.id ? data.songs.find((s) => s.id === input.id) : undefined;
      if (input.id && !existing) throw new BackendError('not-found', 'Az ének nem található.');
      const id = existing?.id ?? newId();

      const created: string[] = [];
      let lyricsPdfPath: string | null;
      let chordsPdfPath: string | null;
      try {
        lyricsPdfPath = await applyFile(id, 'lyrics', fileChanges.lyricsPdf, existing?.lyricsPdfPath ?? null, created);
        chordsPdfPath = await applyFile(id, 'chords', fileChanges.chordsPdf, existing?.chordsPdfPath ?? null, created);
      } catch (e) {
        await Promise.all(created.map(removeFile));
        throw e instanceof BackendError ? e : new BackendError('unknown', FILE_ERROR, { cause: e });
      }

      const now = new Date().toISOString();
      const tagIds = [...new Set(input.tagIds)].filter((tid) => data.tags.some((t) => t.id === tid));
      const row: StoredSong = {
        id,
        title,
        tempo: input.tempo,
        key: input.key,
        notes: input.notes,
        link: input.link,
        lyricsPdfPath,
        chordsPdfPath,
        chordpro: input.chordpro,
        searchText: input.searchText,
        tagIds,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const idx = data.songs.findIndex((s) => s.id === id);
      if (idx === -1) data.songs.push(row);
      else data.songs[idx] = row;
      persist();

      // Old files are removed only after the row is saved.
      const stale = [existing?.lyricsPdfPath, existing?.chordsPdfPath].filter(
        (p): p is string => !!p && p !== lyricsPdfPath && p !== chordsPdfPath,
      );
      await Promise.all(stale.map(removeFile));

      return toSong(row);
    },

    async deleteSong(id) {
      requireEditor();
      const row = data.songs.find((s) => s.id === id);
      if (!row) return;
      data.songs = data.songs.filter((s) => s.id !== id);
      for (const sl of data.setlists) sl.items = sl.items.filter((i) => i.songId !== id);
      persist();
      await Promise.all(
        [row.lyricsPdfPath, row.chordsPdfPath].filter((p): p is string => !!p).map(removeFile),
      );
    },

    async listTags() {
      return data.tags.map(toTag).sort(byName);
    },

    async createTag(name) {
      requireEditor();
      const trimmed = name.trim().replace(/\s+/g, ' ');
      if (!trimmed) throw new BackendError('invalid', 'A címke neve nem lehet üres.');
      const lower = trimmed.toLocaleLowerCase('hu');
      const found = data.tags.find((t) => t.name.toLocaleLowerCase('hu') === lower);
      if (found) return toTag(found);
      const tag: StoredTag = { id: newId(), name: trimmed };
      data.tags.push(tag);
      persist();
      return toTag(tag);
    },

    async deleteTag(id) {
      requireEditor();
      data.tags = data.tags.filter((t) => t.id !== id);
      for (const s of data.songs) s.tagIds = s.tagIds.filter((t) => t !== id);
      persist();
    },

    async listSetlists() {
      return [...data.setlists].sort(compareSetlists).map(toSetlist);
    },

    async getSetlist(id) {
      const sl = data.setlists.find((s) => s.id === id);
      return sl ? toSetlist(sl) : null;
    },

    async saveSetlist(input: SetlistInput) {
      requireEditor();
      const name = input.name.trim();
      if (!name) throw new BackendError('invalid', 'A lista nevének megadása kötelező.');
      const date = input.date || null;
      if (input.id) {
        const sl = data.setlists.find((s) => s.id === input.id);
        if (!sl) throw new BackendError('not-found', 'A próbalista nem található.');
        sl.name = name;
        sl.date = date;
        persist();
        return toSetlist(sl);
      }
      const sl: StoredSetlist = { id: newId(), name, date, createdAt: new Date().toISOString(), items: [] };
      data.setlists.push(sl);
      persist();
      return toSetlist(sl);
    },

    async setSetlistItems(id, items: SetlistItem[]) {
      requireEditor();
      const sl = data.setlists.find((s) => s.id === id);
      if (!sl) throw new BackendError('not-found', 'A próbalista nem található.');
      sl.items = items
        .filter((i) => data.songs.some((s) => s.id === i.songId))
        .map((i) => ({ songId: i.songId, transpose: clampTranspose(i.transpose) }));
      persist();
    },

    async deleteSetlist(id) {
      requireEditor();
      data.setlists = data.setlists.filter((s) => s.id !== id);
      persist();
    },

    fileUrl(path) {
      return urls.get(path) ?? '';
    },

    async signIn(password) {
      if (password !== DEMO_PASSWORD) throw new BackendError('wrong-password');
      setEditor(true);
    },

    async signOut() {
      setEditor(false);
    },

    async isEditor() {
      return editor;
    },

    onAuthChange(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
