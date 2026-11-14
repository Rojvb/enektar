import { parseChord, transposeChordText } from './chord';
import { keyPrefersFlats, normalizeKey, transposeKey } from './key';
import { parseChordPro, parseDirective } from './parse';
import { isCommentLine, type Sheet } from './types';

/**
 * Guess the key from the first parsable chord of the sheet: its root, plus "m" when that
 * chord is minor (e.g. first chord "Am7" → "Am"). Null when the sheet has no chords.
 */
export function sheetKeyGuess(sheet: Sheet): string | null {
  for (const section of sheet.sections) {
    for (const line of section.lines) {
      if (isCommentLine(line)) continue;
      for (const seg of line.segments) {
        if (!seg.chord) continue;
        const tok = seg.chord.split(/\s+/)[0];
        const c = parseChord(tok);
        if (!c) continue;
        const minor = /^(m(?!aj)|-)/.test(c.quality);
        return c.root + c.accidental + (minor ? 'm' : '');
      }
    }
  }
  return null;
}

/**
 * Decide chord spelling for a transposition: the base key is `baseKey` if recognized,
 * else the sheet's `{key:}` directive, else the first chord. Flats if the target key prefers them.
 */
export function preferFlatsFor(sheet: Sheet, semitones: number, baseKey?: string | null): boolean {
  const base = normalizeKey(baseKey) ?? normalizeKey(sheet.key) ?? sheetKeyGuess(sheet);
  if (!base) return false;
  return keyPrefersFlats(transposeKey(base, semitones));
}

/**
 * Rewrite only the chords inside `[...]` in ChordPro text, shifted by `n` semitones.
 * Everything else (directives, lyrics, line endings, whitespace) is preserved byte-for-byte.
 */
export function transposeSource(src: string, n: number, baseKey?: string | null): string {
  if (((Math.trunc(n) % 12) + 12) % 12 === 0) return src;
  const flats = preferFlatsFor(parseChordPro(src), n, baseKey);
  // Split keeping the line terminators so they are re-emitted untouched.
  const parts = src.split(/(\r\n|\r|\n)/);
  for (let i = 0; i < parts.length; i += 2) {
    const line = parts[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || parseDirective(trimmed)) continue;
    parts[i] = line.replace(/\[([^\]]*)\]/g, (_m, chord: string) => '[' + transposeChordText(chord, n, flats) + ']');
  }
  return parts.join('');
}

/** Lyrics only: chords and directives removed, comments kept as their own lines. For search. */
export function toPlainText(src: string): string {
  const sheet = parseChordPro(src);
  const blocks: string[] = [];
  for (const section of sheet.sections) {
    const lines: string[] = [];
    if (section.label) lines.push(section.label);
    for (const line of section.lines) {
      const text = isCommentLine(line) ? line.comment : line.segments.map((s) => s.text).join('');
      const clean = text.replace(/\s+/g, ' ').trim();
      if (clean) lines.push(clean);
    }
    if (lines.length) blocks.push(lines.join('\n'));
  }
  return blocks.join('\n\n');
}
