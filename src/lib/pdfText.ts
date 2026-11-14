// PDF text extraction (pdfjs-dist) and chord import. See docs/PLAN.md task 3b.
// TODO(task 3b): implement. Signatures are fixed; the Songs UI depends on them.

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

/** Plain text of all pages (lines joined with \n), for search indexing. Rejects on unreadable PDF. */
export async function extractPdfText(file: Blob): Promise<string> {
  void file;
  return '';
}

/** Text lines with x positions, grouped by baseline, in reading order. */
export async function extractPdfLines(file: Blob): Promise<PdfLine[]> {
  void file;
  return [];
}

/**
 * Best-effort conversion of a "chords printed above lyrics" PDF to ChordPro.
 * Returns '' when no chord lines are detected (e.g. scanned PDF or lyrics-only).
 */
export async function importChordsFromPdf(file: Blob): Promise<string> {
  void file;
  return '';
}
