// Client-side, accent-insensitive song search (see docs/SPEC.md "Search").

import type { Song } from './backend/types';

/** Lowercase, strip diacritics (á é í ó ö ő ú ü ű …), collapse whitespace, trim. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export type SongMatch = { kind: 'title' | 'text'; snippet?: string };

type Searchable = Pick<Song, 'title' | 'searchText'>;

const SNIPPET_LENGTH = 60;
const SNIPPET_LEAD = 20;

function makeSnippet(text: string, index: number, matchLength: number): string {
  let start = Math.max(0, index - SNIPPET_LEAD);
  let end = Math.min(text.length, Math.max(start + SNIPPET_LENGTH, index + matchLength));
  // Snap to word boundaries so the snippet does not start/end mid-word.
  if (start > 0) {
    const space = text.indexOf(' ', start);
    if (space !== -1 && space < index) start = space + 1;
  }
  if (end < text.length) {
    const space = text.lastIndexOf(' ', end);
    if (space > index + matchLength) end = space;
  }
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

/**
 * Matches a song against a query. Every query word must occur (as a substring)
 * in the title or in `searchText`. Returns kind 'title' when all words occur in
 * the title, otherwise kind 'text' with a snippet of `searchText` around the
 * first word that is not in the title. An empty query matches every song.
 *
 * `song.searchText` is expected to be normalized already.
 */
export function matchSong(song: Searchable, query: string): SongMatch | null {
  const q = normalize(query);
  if (!q) return { kind: 'title' };
  const words = q.split(' ');
  const title = normalize(song.title);
  const text = song.searchText;

  let snippetAt = -1;
  let snippetLen = 0;
  for (const word of words) {
    if (title.includes(word)) continue;
    const idx = text.indexOf(word);
    if (idx === -1) return null;
    if (snippetAt === -1) {
      snippetAt = idx;
      snippetLen = word.length;
    }
  }
  if (snippetAt === -1) return { kind: 'title' };
  return { kind: 'text', snippet: makeSnippet(text, snippetAt, snippetLen) };
}

/**
 * Returns the songs matching `query`: title matches first, then text matches,
 * each group sorted by title with Hungarian collation.
 */
export function filterSongs<T extends Searchable>(songs: readonly T[], query: string): T[] {
  const byTitle = (a: T, b: T) => a.title.localeCompare(b.title, 'hu');
  const titleHits: T[] = [];
  const textHits: T[] = [];
  for (const song of songs) {
    const m = matchSong(song, query);
    if (!m) continue;
    (m.kind === 'title' ? titleHits : textHits).push(song);
  }
  return [...titleHits.sort(byTitle), ...textHits.sort(byTitle)];
}
