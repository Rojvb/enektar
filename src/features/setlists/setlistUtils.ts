// Pure helpers for the setlist screens.

import type { Setlist, SetlistItem, Song } from '../../lib/backend';
import { shiftedKey } from '../songs/songKey';

export const TRANSPOSE_MIN = -11;
export const TRANSPOSE_MAX = 11;

export function clampTranspose(n: number): number {
  return Math.min(TRANSPOSE_MAX, Math.max(TRANSPOSE_MIN, n));
}

/** New array with the element at `from` moved to index `to` (a copy when either index is out of range). */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from === to || from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Newest date first, undated last, then newest created first. */
export function sortSetlists(list: readonly Setlist[]): Setlist[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) {
      if (a.date === null) return 1;
      if (b.date === null) return -1;
      return a.date < b.date ? 1 : -1;
    }
    return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
  });
}

const dateFormat = new Intl.DateTimeFormat('hu-HU', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** "2026. november 16." for an ISO date (YYYY-MM-DD); null when missing or invalid. */
export function formatSetlistDate(date: string | null): string | null {
  if (!date) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  return dateFormat.format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))));
}

/** "2026. november 16. · 5 ének", or just "5 ének" without a date. */
export function setlistSummary(date: string | null, count: number): string {
  const d = formatSetlistDate(date);
  return d ? `${d} · ${count} ének` : `${count} ének`;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** Key shown for a setlist item: "C", "D (eredetileg C)", or "+2" when the song has no key. */
export function itemKeyLabel(songKey: string | null, transpose: number): string {
  const key = songKey?.trim() || null;
  if (transpose === 0) return key ?? '';
  if (!key) return signed(transpose);
  const target = shiftedKey(key, transpose);
  return target ? `${target} (eredetileg ${key})` : `${key} (${signed(transpose)})`;
}

export interface ResolvedItem {
  item: SetlistItem;
  song: Song;
}

/** Items whose song still exists, in order (deleted songs are skipped). */
export function resolveItems(setlist: Setlist, songs: readonly Song[]): ResolvedItem[] {
  const byId = new Map(songs.map((s) => [s.id, s]));
  const out: ResolvedItem[] = [];
  for (const item of setlist.items) {
    const song = byId.get(item.songId);
    if (song) out.push({ item, song });
  }
  return out;
}
