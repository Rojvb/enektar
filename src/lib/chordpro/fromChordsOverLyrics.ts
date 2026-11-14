// Convert "chords printed above lyrics" layouts (PDF lines with x positions, or monospace
// plain text) into ChordPro with inline [Chord]s. Best effort; the result is editable.
import type { PdfLine } from '../pdfText';
import { isChordToken } from './chord';

/** One text row with the x position of every character (PDF units, or columns for text). */
interface Row {
  text: string;
  /** Start x of each character; same length as `text`. */
  xs: number[];
  /** x just after the last character. */
  endX: number;
  /** Average character width (1 for monospace text). */
  charWidth: number;
  page: number;
}

type Entry = Row | null; // null = blank line / stanza break

const HEADER_RE =
  /^(\d+\.?|vers(szak)?\s*\d*|refr[eé]n|r:?|bridge|híd|átvezetés|outro|intro|előjáték|kóda|coda)[:.]?\s*$/iu;

/** A vertical step this many times the median line spacing counts as a stanza break. */
const GAP_FACTOR = 1.7;

function isHeader(text: string): boolean {
  const t = text.trim();
  if (t === '') return false;
  if (HEADER_RE.test(t)) return true;
  // Short label ending with ':' ("Refrén 2:", "Utolsó refrén:").
  return t.endsWith(':') && t.length <= 25 && t.split(/\s+/).length <= 3;
}

function headerLabel(text: string): string {
  return text.trim().replace(/\s*:$/, '').trim();
}

interface Token {
  text: string;
  start: number;
}

function tokens(text: string): Token[] {
  const out: Token[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out.push({ text: m[0], start: m.index });
  return out;
}

function isChordLine(text: string): boolean {
  const toks = tokens(text);
  return toks.length > 0 && toks.every((t) => isChordToken(t.text));
}

/**
 * "Intro: G D Em" → label "Intro" and the chord tokens. Null if the line is not a label
 * (section header word or short "...:" prefix) followed by at least one chord.
 */
function splitLabelChords(text: string): { label: string; chords: Token[] } | null {
  const toks = tokens(text);
  if (toks.length < 2 || isChordToken(toks[0].text)) return null;
  let k = toks.length;
  while (k > 0 && isChordToken(toks[k - 1].text)) k--;
  if (k === 0 || k === toks.length) return null;
  const labelText = text.slice(0, toks[k - 1].start + toks[k - 1].text.length);
  if (!isHeader(labelText)) return null;
  return { label: headerLabel(labelText), chords: toks.slice(k) };
}

function chordsOnly(chords: Token[]): string {
  return chords.map((c) => `[${c.text}]`).join(' ');
}

/** Insert the chords of `chordRow` into `lyric` at the best-matching character positions. */
function mergeChordsIntoLyric(chordRow: Row, lyric: Row, monospace: boolean): string {
  const text = lyric.text;
  const lead = /^\s*/.exec(text)![0].length;
  const tail = text.replace(/\s+$/, '').length;
  const endX = tail < text.length ? lyric.xs[tail] : lyric.endX;
  const placed: { index: number; pad: number; chord: string }[] = [];

  for (const tok of tokens(chordRow.text)) {
    const x = chordRow.xs[tok.start];
    let index: number;
    let pad = 0;
    if (monospace ? x >= tail : x >= endX + lyric.charWidth / 2) {
      // Beyond the end of the lyric: pad with spaces to roughly the chord's column.
      index = tail;
      pad = Math.max(1, Math.round((x - endX) / lyric.charWidth));
    } else {
      index = lead;
      let best = Infinity;
      for (let i = lead; i < tail; i++) {
        const d = Math.abs(lyric.xs[i] - x);
        if (d < best) {
          best = d;
          index = i;
        }
      }
    }
    placed.push({ index, pad, chord: tok.text });
  }

  let out = '';
  let pos = lead;
  let padded = 0; // spaces already appended after the lyric end
  for (const p of placed) {
    if (p.index > pos) {
      out += text.slice(pos, p.index);
      pos = p.index;
    }
    if (p.pad > padded) {
      out += ' '.repeat(p.pad - padded);
      padded = p.pad;
    }
    out += `[${p.chord}]`;
  }
  out += text.slice(pos, tail);
  return out;
}

interface Converted {
  text: string;
  chordLines: number;
}

function convert(entries: Entry[], monospace: boolean): Converted {
  const out: string[] = [];
  let chordLines = 0;
  const blank = () => {
    if (out.length > 0 && out[out.length - 1] !== '') out.push('');
  };

  for (let i = 0; i < entries.length; i++) {
    const row = entries[i];
    if (row === null || row.text.trim() === '') {
      blank();
      continue;
    }
    const trimmed = row.text.trim();

    if (isChordLine(trimmed)) {
      chordLines++;
      const next = entries[i + 1];
      if (
        next &&
        next.page === row.page &&
        next.text.trim() !== '' &&
        !isChordLine(next.text) &&
        !isHeader(next.text) &&
        !splitLabelChords(next.text)
      ) {
        out.push(mergeChordsIntoLyric(row, next, monospace));
        i++;
      } else {
        out.push(chordsOnly(tokens(row.text)));
      }
      continue;
    }

    const labelled = splitLabelChords(trimmed);
    if (labelled) {
      chordLines++;
      blank();
      out.push(`{comment: ${labelled.label}}`);
      out.push(chordsOnly(labelled.chords));
      continue;
    }

    if (isHeader(trimmed)) {
      blank();
      out.push(`{comment: ${headerLabel(trimmed)}}`);
      continue;
    }

    out.push(monospace ? row.text.replace(/\s+$/, '') : trimmed);
  }

  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return { text: out.join('\n'), chordLines };
}

/** Lay out a PDF line as characters with x positions (a space is inserted at word gaps). */
function pdfRow(line: PdfLine): Row {
  const items = [...line.items].sort((a, b) => a.x - b.x);
  let chars = 0;
  let width = 0;
  for (const it of items) {
    chars += it.str.length;
    width += it.width;
  }
  const charWidth = chars > 0 && width > 0 ? width / chars : 1;

  let text = '';
  const xs: number[] = [];
  let prevEnd = -Infinity;
  for (const it of items) {
    if (it.str === '') continue;
    if (
      text !== '' &&
      it.x - prevEnd > charWidth * 0.25 &&
      !/\s$/.test(text) &&
      !/^\s/.test(it.str)
    ) {
      text += ' ';
      xs.push(prevEnd);
    }
    const n = it.str.length;
    for (let k = 0; k < n; k++) xs.push(it.x + (it.width * k) / n);
    text += it.str;
    prevEnd = Math.max(prevEnd, it.x + it.width);
  }

  // Trim surrounding whitespace, keeping xs aligned.
  const lead = /^\s*/.exec(text)![0].length;
  const kept = text.replace(/\s+$/, '').length;
  const trimmedText = text.slice(lead, Math.max(lead, kept));
  const trimmedXs = xs.slice(lead, Math.max(lead, kept));
  const endX = kept < text.length ? xs[kept] : prevEnd;
  return {
    text: trimmedText,
    xs: trimmedXs,
    endX: Number.isFinite(endX) ? endX : 0,
    charWidth,
    page: line.page,
  };
}

/** Plain text of a PDF line (items joined, a space at word gaps). */
export function pdfLineText(line: PdfLine): string {
  return pdfRow(line).text;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function pdfEntries(lines: PdfLine[]): Entry[] {
  const steps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].page === lines[i - 1].page) {
      const d = lines[i - 1].y - lines[i].y;
      if (d > 0) steps.push(d);
    }
  }
  const threshold = steps.length > 0 ? median(steps) * GAP_FACTOR : Infinity;

  const entries: Entry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const prev = lines[i - 1];
    if (prev && prev.page === lines[i].page && prev.y - lines[i].y > threshold) entries.push(null);
    entries.push(pdfRow(lines[i]));
  }
  return entries;
}

/** Convert PDF lines; also reports how many chord lines were found. */
export function convertPdfLines(lines: PdfLine[]): Converted {
  return convert(pdfEntries(lines), false);
}

/** ChordPro from PDF text lines with chords printed above the lyrics (matched by x position). */
export function chordsOverLyricsFromLines(lines: PdfLine[]): string {
  return convertPdfLines(lines).text;
}

function expandTabs(line: string): string {
  if (!line.includes('\t')) return line;
  let out = '';
  for (const ch of line) {
    if (ch === '\t') out += ' '.repeat(8 - (out.length % 8));
    else out += ch;
  }
  return out;
}

/** ChordPro from monospace plain text with chords above the lyrics (matched by column). */
export function chordsOverLyricsFromText(text: string): string {
  const entries: Entry[] = text.split(/\r\n|\r|\n/).map((raw) => {
    const line = expandTabs(raw).replace(/\s+$/, '');
    if (line === '') return null;
    return {
      text: line,
      xs: Array.from({ length: line.length }, (_, i) => i),
      endX: line.length,
      charWidth: 1,
      page: 0,
    };
  });
  return convert(entries, true).text;
}
