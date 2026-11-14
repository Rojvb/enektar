// PDF text extraction (pdfjs-dist) and chord import. See docs/PLAN.md task 3b.
// pdfjs is loaded lazily with dynamic import() so it lands in its own chunk.
// Only the worker URL (a string) is imported statically; the worker file is emitted as an asset.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { convertPdfLines, pdfLineText } from './chordpro/fromChordsOverLyrics';

export interface PdfTextItem {
  str: string;
  /** Left x position in PDF units. */
  x: number;
  /** Rendered width in PDF units. */
  width: number;
}

export interface PdfLine {
  page: number;
  /** Baseline y (PDF units, larger = higher on page). */
  y: number;
  /** Items sorted by x. */
  items: PdfTextItem[];
}

/** A positioned text run as read from a page, before grouping into lines. */
export interface RawTextItem {
  str: string;
  x: number;
  /** Baseline y. */
  y: number;
  width: number;
  /** Font size / glyph height in PDF units (0 if unknown). */
  height: number;
}

const UNREADABLE = 'A PDF nem olvasható.';

type Pdfjs = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<Pdfjs> | null = null;

function loadPdfjs(): Promise<Pdfjs> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    });
    // Allow a retry after e.g. a failed chunk load.
    pdfjsPromise.catch(() => {
      pdfjsPromise = null;
    });
  }
  return pdfjsPromise;
}

/**
 * Group the text runs of one page into lines: same baseline (within a tolerance relative to
 * the font size), lines top to bottom, items left to right; touching runs are merged.
 */
export function groupIntoLines(page: number, raw: RawTextItem[]): PdfLine[] {
  // Whitespace-only runs (pdfjs also synthesizes them for gaps) are dropped: merging them
  // would blur the x positions of the words around them. Gaps become spaces again later.
  const items = raw
    .filter((it) => it.str.trim() !== '' && Number.isFinite(it.x) && Number.isFinite(it.y))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const groups: { y: number; height: number; items: RawTextItem[] }[] = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    const tol = Math.max(2, 0.3 * Math.max(it.height, g?.height ?? 0));
    if (g && Math.abs(g.y - it.y) <= tol) {
      g.items.push(it);
      g.height = Math.max(g.height, it.height);
    } else {
      groups.push({ y: it.y, height: it.height, items: [it] });
    }
  }

  const lines: PdfLine[] = [];
  for (const g of groups) {
    g.items.sort((a, b) => a.x - b.x);
    const merged: PdfTextItem[] = [];
    for (const it of g.items) {
      const prev = merged[merged.length - 1];
      const touchGap = 0.1 * (it.height || g.height || 10);
      if (prev && it.x - (prev.x + prev.width) <= touchGap && it.x >= prev.x) {
        prev.str += it.str;
        prev.width = Math.max(prev.width, it.x + it.width - prev.x);
      } else {
        merged.push({ str: it.str, x: it.x, width: it.width });
      }
    }
    lines.push({ page, y: g.y, items: merged });
  }
  return lines;
}

async function readLines(file: Blob): Promise<PdfLine[]> {
  let pdfjs: Pdfjs;
  let data: Uint8Array;
  try {
    pdfjs = await loadPdfjs();
    data = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Error(UNREADABLE);
  }

  const task = pdfjs.getDocument({ data });
  try {
    const doc = await task.promise;
    const lines: PdfLine[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const raw: RawTextItem[] = [];
      for (const item of content.items) {
        if (!('str' in item)) continue; // marked-content markers
        const t = item.transform as number[];
        raw.push({
          str: item.str,
          x: t[4],
          y: t[5],
          width: item.width,
          height: item.height || Math.hypot(t[2], t[3]),
        });
      }
      lines.push(...groupIntoLines(p, raw));
      page.cleanup();
    }
    return lines;
  } catch {
    throw new Error(UNREADABLE);
  } finally {
    await task.destroy().catch(() => undefined);
  }
}

/** Plain text of all pages (lines joined with \n), for search indexing. Rejects on unreadable PDF. */
export async function extractPdfText(file: Blob): Promise<string> {
  const lines = await readLines(file);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (i > 0 && lines[i].page !== lines[i - 1].page) out.push('');
    out.push(pdfLineText(lines[i]));
  }
  return out.join('\n');
}

/** Text lines with x positions, grouped by baseline, in reading order. */
export async function extractPdfLines(file: Blob): Promise<PdfLine[]> {
  return readLines(file);
}

/**
 * Best-effort conversion of a "chords printed above lyrics" PDF to ChordPro.
 * Returns '' when no chord lines are detected (e.g. scanned PDF or lyrics-only).
 */
export async function importChordsFromPdf(file: Blob): Promise<string> {
  const { text, chordLines } = convertPdfLines(await readLines(file));
  return chordLines > 0 ? text : '';
}
