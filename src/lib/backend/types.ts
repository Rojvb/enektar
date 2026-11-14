// Domain types and the Backend interface (see docs/SPEC.md "Data model").
// Pages and components depend only on these types, never on a concrete backend.

export type Tempo = 'gyors' | 'lassu';

export interface Tag {
  id: string;
  name: string;
}

export interface Song {
  id: string;
  title: string;
  tempo: Tempo;
  /** Key (hangnem), e.g. "G", "Esz". */
  key: string | null;
  /** Notes (megjegyzés). */
  notes: string | null;
  /** YouTube / recording URL. */
  link: string | null;
  /** Storage path of the lyrics PDF; resolve with `backend.fileUrl(path)`. */
  lyricsPdfPath: string | null;
  /** Storage path of the chords PDF; resolve with `backend.fileUrl(path)`. */
  chordsPdfPath: string | null;
  /** ChordPro text, e.g. "[G]Csodás [D]kegyelem". */
  chordpro: string | null;
  /** Normalized search text: extracted PDF text + ChordPro plain text. */
  searchText: string;
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
}

export interface SetlistItem {
  songId: string;
  /** Semitone offset for this setlist, -11..11. */
  transpose: number;
}

export interface Setlist {
  id: string;
  name: string;
  /** ISO date (YYYY-MM-DD) or null. */
  date: string | null;
  createdAt: string;
  /** Ordered. */
  items: SetlistItem[];
}

/** Input for `saveSong`. Omit `id` to create a new song. */
export interface SongInput {
  id?: string;
  title: string;
  tempo: Tempo;
  key: string | null;
  notes: string | null;
  link: string | null;
  chordpro: string | null;
  /** Computed by the caller, already passed through `normalize()`. */
  searchText: string;
  tagIds: string[];
}

/**
 * File changes for `saveSong`:
 * `undefined` = keep the existing file, `null` = remove it, `File` = replace it.
 */
export interface SongFiles {
  lyricsPdf?: File | null;
  chordsPdf?: File | null;
}

export interface SetlistInput {
  id?: string;
  name: string;
  date: string | null;
}

export interface Backend {
  listSongs(): Promise<Song[]>;
  getSong(id: string): Promise<Song | null>;
  saveSong(input: SongInput, files: SongFiles): Promise<Song>;
  deleteSong(id: string): Promise<void>;

  listTags(): Promise<Tag[]>;
  /** Returns the existing tag when one with the same name (case-insensitive) exists. */
  createTag(name: string): Promise<Tag>;
  deleteTag(id: string): Promise<void>;

  listSetlists(): Promise<Setlist[]>;
  getSetlist(id: string): Promise<Setlist | null>;
  saveSetlist(input: SetlistInput): Promise<Setlist>;
  /** Replaces the setlist's items; array order is the setlist order. */
  setSetlistItems(id: string, items: SetlistItem[]): Promise<void>;
  deleteSetlist(id: string): Promise<void>;

  /** Public URL for a storage path. May be '' if not resolvable (see demo backend). */
  fileUrl(path: string): string;

  signIn(password: string): Promise<void>;
  signOut(): Promise<void>;
  isEditor(): Promise<boolean>;
  /** Subscribes to editor state changes; returns an unsubscribe function. */
  onAuthChange(cb: (isEditor: boolean) => void): () => void;
}

export type BackendErrorCode =
  | 'forbidden'
  | 'wrong-password'
  | 'network'
  | 'not-found'
  | 'invalid'
  | 'config'
  | 'unknown';

const DEFAULT_MESSAGES: Record<BackendErrorCode, string> = {
  forbidden: 'Nincs jogosultság a szerkesztéshez.',
  'wrong-password': 'Hibás jelszó.',
  network: 'Hálózati hiba. Próbáld újra.',
  'not-found': 'A keresett elem nem található.',
  invalid: 'Érvénytelen adat.',
  config: 'A szerver nincs megfelelően beállítva.',
  unknown: 'Váratlan hiba történt. Próbáld újra.',
};

/** Error thrown by backends; `message` is Hungarian and safe to show to users. */
export class BackendError extends Error {
  readonly code: BackendErrorCode;

  constructor(code: BackendErrorCode, message?: string, options?: { cause?: unknown }) {
    super(message ?? DEFAULT_MESSAGES[code], options);
    this.name = 'BackendError';
    this.code = code;
  }
}
