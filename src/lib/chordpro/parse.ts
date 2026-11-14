import type { Section, SectionKind, Segment, Sheet } from './types';

const DIRECTIVE_RE = /^\{\s*([^:}\s]+)\s*(?::\s*([\s\S]*?))?\s*\}$/;

export interface Directive {
  name: string; // lower-case
  value: string; // '' when absent
}

/** Parse a trimmed line as a `{name: value}` directive, or null. */
export function parseDirective(trimmed: string): Directive | null {
  const m = DIRECTIVE_RE.exec(trimmed);
  if (!m) return null;
  return { name: m[1].toLowerCase(), value: (m[2] ?? '').trim() };
}

export function splitLines(src: string): string[] {
  return src.split(/\r\n|\r|\n/);
}

/** Split a lyric line with inline `[Chord]`s into segments. */
export function parseSegments(line: string): Segment[] {
  const segments: Segment[] = [];
  const re = /\[([^\]]*)\]/g;
  let last = 0;
  let chord: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const text = line.slice(last, m.index);
    if (chord !== null || text !== '') segments.push({ chord, text });
    chord = m[1].trim();
    last = re.lastIndex;
  }
  const rest = line.slice(last);
  if (chord !== null || rest !== '') segments.push({ chord, text: rest });
  return segments;
}

const COMMENT_DIRECTIVES = new Set([
  'comment', 'c', 'comment_italic', 'ci', 'comment_box', 'cb', 'highlight',
]);

export function parseChordPro(src: string): Sheet {
  const sheet: Sheet = { sections: [] };
  let env: SectionKind | null = null; // inside {soc}…{eoc} or {sov}…{eov}
  // Cast keeps TS from narrowing to `null`; the closures below reassign it.
  let current = null as Section | null;

  const close = () => {
    if (current && (current.lines.length > 0 || current.label)) sheet.sections.push(current);
    current = null;
  };
  const open = (kind: SectionKind, label?: string): Section => {
    const s: Section = { kind, lines: [] };
    if (label) s.label = label;
    current = s;
    return s;
  };

  for (const raw of splitLines(src)) {
    const trimmed = raw.trim();

    if (trimmed === '') {
      close();
      continue;
    }
    if (trimmed.startsWith('#')) continue; // ChordPro source comment

    const d = parseDirective(trimmed);
    if (d) {
      switch (d.name) {
        case 'title':
        case 't':
          if (sheet.title === undefined && d.value) sheet.title = d.value;
          break;
        case 'key':
          if (sheet.key === undefined && d.value) sheet.key = d.value;
          break;
        case 'start_of_chorus':
        case 'soc':
          close();
          env = 'chorus';
          open('chorus', d.value || undefined);
          break;
        case 'start_of_verse':
        case 'sov':
          close();
          env = 'verse';
          open('verse', d.value || undefined);
          break;
        case 'end_of_chorus':
        case 'eoc':
        case 'end_of_verse':
        case 'eov':
          close();
          env = null;
          break;
        default:
          if (COMMENT_DIRECTIVES.has(d.name)) {
            if (!d.value) break;
            const sec: Section | null = current;
            if (sec === null) open(env ?? 'other', d.value);
            else if (sec.lines.length === 0 && !sec.label) sec.label = d.value;
            else sec.lines.push({ comment: d.value });
          }
          // unknown directives are ignored
          break;
      }
      continue;
    }

    const sec: Section = current ?? open(env ?? 'other');
    sec.lines.push({ segments: parseSegments(raw.replace(/\s+$/, '')) });
  }
  close();
  return sheet;
}
