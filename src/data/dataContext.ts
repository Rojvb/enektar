import { createContext } from 'react';
import type { Setlist, SetlistInput, SetlistItem, Song, SongFiles, SongInput, Tag } from '../lib/backend';

export interface DataState {
  songs: Song[];
  tags: Tag[];
  /** Ordered as the backend returns them (newest date first). */
  setlists: Setlist[];
  /** True until the first load has finished (and again while `reload()` runs). */
  loading: boolean;
  /** Hungarian error message of the last failed load, or null. */
  error: string | null;
  reload(): Promise<void>;
  /** The wrappers below call the backend, then refresh the affected lists. They rethrow BackendError. */
  saveSong(input: SongInput, files: SongFiles): Promise<Song>;
  deleteSong(id: string): Promise<void>;
  createTag(name: string): Promise<Tag>;
  saveSetlist(input: SetlistInput): Promise<Setlist>;
  setSetlistItems(id: string, items: SetlistItem[]): Promise<void>;
  deleteSetlist(id: string): Promise<void>;
}

export const DataContext = createContext<DataState | null>(null);
