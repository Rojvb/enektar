import type { Accidental, Chord } from './types';

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// Root letter, accidental, quality (lazy), optional slash bass note.
const CHORD_RE = /^([A-G])([#b♯♭]?)(.*?)(?:\/([A-G])([#b♯♭]?))?$/u;

// The quality must consist only of known chord-symbol tokens. This is what rejects
// ordinary (Hungarian) words such as "Az", "Be", "Esz", "Fel", "Dal", "Ami".
const QUALITY_RE =
  /^(?:maj|M(?=\d)|m|dim|aug|sus|add|no(?=\d)|°|ø|Δ|o(?=\d)|\+|-|[b#♯♭](?=\d)|\d+|\(|\)|\/(?=\d))*$/u;

function normAccidental(a: string | undefined): Accidental {
  if (a === '#' || a === '♯') return '#';
  if (a === 'b' || a === '♭') return 'b';
  return '';
}

/** Pitch class (0–11) of a note letter + accidental. */
export function pitchClass(letter: string, accidental: Accidental): number {
  const base = LETTER_PC[letter];
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return (((base + shift) % 12) + 12) % 12;
}

export function noteName(pc: number, preferFlats: boolean): string {
  const i = ((pc % 12) + 12) % 12;
  return preferFlats ? FLAT_NAMES[i] : SHARP_NAMES[i];
}

/** Parse a chord symbol (international notation). Returns null if `s` is not a chord. */
export function parseChord(s: string): Chord | null {
  const m = CHORD_RE.exec(s.trim());
  if (!m) return null;
  const [, root, acc, quality, bassLetter, bassAcc] = m;
  if (!QUALITY_RE.test(quality)) return null;
  // Parentheses must balance: "C(" or "C)" are not chords.
  let depth = 0;
  for (const ch of quality) {
    if (ch === '(') depth++;
    else if (ch === ')' && --depth < 0) return null;
  }
  if (depth !== 0) return null;
  const chord: Chord = { root, accidental: normAccidental(acc), quality };
  if (bassLetter) chord.bass = bassLetter + normAccidental(bassAcc);
  return chord;
}

/**
 * True if `s` looks like a chord token on a chords-over-lyrics line:
 * a parsable chord, an optional chord in parentheses like "(G)", or "N.C." (no chord).
 */
export function isChordToken(s: string): boolean {
  const t = s.trim();
  if (/^N\.?C\.?$/.test(t)) return true;
  if (parseChord(t)) return true;
  const paren = /^\((.+)\)$/.exec(t);
  return paren !== null && parseChord(paren[1]) !== null;
}

function normalizeShift(semitones: number): number {
  return ((Math.trunc(semitones) % 12) + 12) % 12;
}

function shiftNote(note: string, n: number, preferFlats: boolean): string {
  const pc = pitchClass(note[0], normAccidental(note.slice(1)));
  return noteName(pc + n, preferFlats);
}

/**
 * Transpose one chord symbol by `semitones` (any integer, taken mod 12).
 * Root and slash bass move; the quality is kept. Unparsable input is returned unchanged.
 */
export function transposeChord(chord: string, semitones: number, preferFlats = false): string {
  const n = normalizeShift(semitones);
  if (n === 0) return chord;
  const parsed = parseChord(chord);
  if (!parsed) return chord;
  const lead = /^\s*/.exec(chord)![0];
  const trail = /\s*$/.exec(chord)![0];
  let out = shiftNote(parsed.root + parsed.accidental, n, preferFlats) + parsed.quality;
  if (parsed.bass) out += '/' + shiftNote(parsed.bass, n, preferFlats);
  return lead + out + trail;
}

/**
 * Transpose the content of a ChordPro `[...]` chord: each whitespace-separated token that
 * parses as a chord is transposed; anything else (e.g. "x2", "N.C.") is kept as is.
 */
export function transposeChordText(text: string, semitones: number, preferFlats = false): string {
  if (normalizeShift(semitones) === 0) return text;
  return text.replace(/\S+/g, (tok) => {
    const paren = /^\((.+)\)$/.exec(tok);
    if (paren && parseChord(paren[1])) return '(' + transposeChord(paren[1], semitones, preferFlats) + ')';
    return transposeChord(tok, semitones, preferFlats);
  });
}
