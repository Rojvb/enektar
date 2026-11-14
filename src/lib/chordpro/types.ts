/** One piece of a lyric line: an optional chord sung on the start of `text`. */
export interface Segment {
  chord: string | null;
  text: string;
}

export type Line = { segments: Segment[] } | { comment: string };

export type SectionKind = 'verse' | 'chorus' | 'other';

export interface Section {
  kind: SectionKind;
  label?: string;
  lines: Line[];
}

export interface Sheet {
  title?: string;
  /** Value of the first `{key: X}` directive, as written. */
  key?: string;
  sections: Section[];
}

export type Accidental = '' | '#' | 'b';

export interface Chord {
  /** Upper-case note letter A–G (international: B = B natural). */
  root: string;
  accidental: Accidental;
  /** Everything after the root and before the slash bass, e.g. "m7", "sus4", "(add9)". */
  quality: string;
  /** Slash bass note name, e.g. "D" or "F#". */
  bass?: string;
}

export function isCommentLine(line: Line): line is { comment: string } {
  return 'comment' in line;
}
