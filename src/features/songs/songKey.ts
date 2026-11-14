// Key helpers shared by SongView and the detail page.

import { normalizeKey, parseChordPro, sheetKeyGuess, transposeKey } from '../../lib/chordpro';
import type { Song } from '../../lib/backend';

/** The song's base key: the stored key, else a guess from the first chord of its ChordPro sheet. */
export function songBaseKey(song: Pick<Song, 'key' | 'chordpro'>): string | null {
  if (song.key && song.key.trim()) return song.key.trim();
  if (song.chordpro) return sheetKeyGuess(parseChordPro(song.chordpro));
  return null;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** The transposed key ("D") or null when the base key is unknown/unrecognized. */
export function shiftedKey(baseKey: string | null, transpose: number): string | null {
  if (!baseKey || !normalizeKey(baseKey)) return null;
  return transposeKey(baseKey, transpose);
}

/** "C", "C → D", or "+2" / "C (+2)" when the key cannot be transposed. Null when nothing to show. */
export function keyDisplay(baseKey: string | null, transpose: number): string | null {
  if (transpose === 0) return baseKey;
  const target = shiftedKey(baseKey, transpose);
  if (target) return `${baseKey} → ${target}`;
  return baseKey ? `${baseKey} (${signed(transpose)})` : signed(transpose);
}

/** Hungarian "-ról/-ről" suffix for a key name (A and H are read "á"/"há"; other letters have a front vowel). */
export function fromSuffix(key: string): string {
  return /^[aAhH]/.test(key) ? '-ról' : '-ről';
}

/** Hungarian "-ra/-re" suffix for a key name. */
export function toSuffix(key: string): string {
  return /^[aAhH]/.test(key) ? '-ra' : '-re';
}
