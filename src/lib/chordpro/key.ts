import { pitchClass } from './chord';
import type { Accidental } from './types';

// Conventional spelling of each key (index = pitch class of the tonic).
const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_KEYS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];

const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

interface ParsedKey {
  letter: string; // A–G, upper case, international
  accidental: Accidental;
  minor: boolean;
}

// After the letter: accidental (Hungarian suffix or #/b), optional separator, optional mode word.
const REST_RE = /^(isz|is|esz|es|sz|s|#|♯|b|♭)?[\s-]*(m|min|moll|mol|dúr|dur|maj)?\.?$/u;

function parseKey(input: string): ParsedKey | null {
  const s = input.trim();
  if (!s) return null;
  const first = s[0];
  if (!/^[A-Ha-h]$/.test(first)) return null;
  const m = REST_RE.exec(s.slice(1).toLowerCase());
  if (!m) return null;
  const upper = first.toUpperCase();
  const letter = upper === 'H' ? 'B' : upper; // Hungarian H = B natural
  const accRaw = m[1] ?? '';
  const mode = m[2];

  let accidental: Accidental = '';
  if (accRaw === 'isz' || accRaw === 'is' || accRaw === '#' || accRaw === '♯') accidental = '#';
  else if (accRaw === 'b' || accRaw === '♭') accidental = 'b';
  else if (accRaw === 'sz' || accRaw === 's') {
    // Hungarian "Asz", "Esz" (and German "As", "Es") only.
    if (upper !== 'A' && upper !== 'E') return null;
    accidental = 'b';
  } else if (accRaw === 'esz' || accRaw === 'es') {
    if (upper === 'A' || upper === 'E' || upper === 'H') return null;
    accidental = 'b';
  }
  if (upper === 'H' && accidental !== '') return null;

  let minor: boolean;
  if (mode === 'm' || mode === 'min' || mode === 'moll' || mode === 'mol') minor = true;
  else if (mode === 'dúr' || mode === 'dur' || mode === 'maj') minor = false;
  else minor = first !== upper; // Hungarian convention: lower-case = minor
  return { letter, accidental, minor };
}

/**
 * Normalize a key written in international ("F#", "Bb", "C#m") or Hungarian notation
 * ("Fisz", "Esz", "H", "a", "fisz-moll", "C-dúr") to international ("F#", "Eb", "B", "Am").
 * Returns null if not recognized. "B" is read as international B (natural).
 */
export function normalizeKey(key: string | null | undefined): string | null {
  if (key == null) return null;
  const k = parseKey(key);
  if (!k) return null;
  return k.letter + k.accidental + (k.minor ? 'm' : '');
}

/**
 * Transpose a key by `n` semitones; output is international with conventional spelling
 * ("C#m", "Bb"). With n ≡ 0 (mod 12) the normalized input is returned.
 * Unrecognized input is returned unchanged.
 */
export function transposeKey(key: string, n: number): string {
  const k = parseKey(key);
  if (!k) return key;
  const shift = ((Math.trunc(n) % 12) + 12) % 12;
  if (shift === 0) return k.letter + k.accidental + (k.minor ? 'm' : '');
  const pc = (pitchClass(k.letter, k.accidental) + shift) % 12;
  return (k.minor ? MINOR_KEYS : MAJOR_KEYS)[pc];
}

/** Whether chords in `targetKey` should be spelled with flats (F, Bb, Eb, … Dm, Gm, …). */
export function keyPrefersFlats(targetKey: string | null | undefined): boolean {
  const k = normalizeKey(targetKey);
  if (!k) return false;
  // Any explicitly flat key (e.g. "Abm", "Cb") also prefers flats.
  return FLAT_KEYS.has(k) || /^[A-G]b/.test(k);
}
