// @vitest-environment node
import {
  extractPdfLines,
  extractPdfText,
  groupIntoLines,
  importChordsFromPdf,
  type RawTextItem,
} from './pdfText';

describe('groupIntoLines', () => {
  const item = (str: string, x: number, y: number, width = str.length * 6): RawTextItem => ({
    str,
    x,
    y,
    width,
    height: 12,
  });

  it('groups by baseline with tolerance, top to bottom, left to right', () => {
    const lines = groupIntoLines(1, [
      item('nevét', 110, 686),
      item('G', 50, 700),
      item('Áldjad a', 50, 686.8), // slight baseline jitter
      item('D', 110, 701),
      item('', 0, 650),
    ]);
    expect(lines).toHaveLength(2);
    expect(lines[0].items.map((i) => i.str)).toEqual(['G', 'D']);
    expect(lines[1].items.map((i) => i.str)).toEqual(['Áldjad a', 'nevét']);
    expect(lines.every((l) => l.page === 1)).toBe(true);
    expect(lines[0].y).toBeGreaterThan(lines[1].y);
  });

  it('merges touching runs and drops whitespace-only lines', () => {
    const lines = groupIntoLines(2, [item('Sze', 50, 700), item('nt', 68, 700), item('  ', 50, 600)]);
    expect(lines).toEqual([{ page: 2, y: 700, items: [{ str: 'Szent', x: 50, width: 30 }] }]);
  });
});

// ---- Integration: a tiny hand-written PDF parsed by the real pdfjs (fake worker in Node) ----

type Text = { s: string; x: number; y: number };

function pdfString(s: string): string {
  return '(' + s.replace(/[\\()]/g, (c) => '\\' + c) + ')';
}

/** Build a minimal PDF (Helvetica, WinAnsi) with one page per entry. Latin-1 bytes. */
function buildPdf(pages: Text[][]): Uint8Array {
  const objs: string[] = [];
  const pageIds: number[] = [];
  // 1: catalog, 2: pages, 3: font; then per page: page object + content stream
  let next = 4;
  const pageObjs: { id: number; contentId: number; content: string }[] = [];
  for (const texts of pages) {
    const content = texts
      .map((t) => `BT /F1 12 Tf 1 0 0 1 ${t.x} ${t.y} Tm ${pdfString(t.s)} Tj ET`)
      .join('\n');
    pageObjs.push({ id: next, contentId: next + 1, content });
    pageIds.push(next);
    next += 2;
  }
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  for (const p of pageObjs) {
    objs[p.id] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${p.contentId} 0 R >>`;
    objs[p.contentId] = `<< /Length ${p.content.length} >>\nstream\n${p.content}\nendstream`;
  }

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) {
    offsets[i] = out.length;
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0) & 0xff);
}

function blob(bytes: Uint8Array): Blob {
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}

// Helvetica 12pt advance widths: "Áldjad a " = 49.356 → "nevét" starts at x = 72 + 49.356.
const chordsPdf = buildPdf([
  [
    { s: 'Refrén:', x: 72, y: 760 },
    { s: 'G', x: 72, y: 740 },
    { s: 'D', x: 121.5, y: 740 },
    { s: 'Áldjad a nevét', x: 72, y: 726 },
  ],
  [{ s: 'Ámen', x: 72, y: 760 }],
]);

describe('pdfjs integration (node)', () => {
  beforeAll(async () => {
    // Use the worker in-process instead of a Web Worker / dynamic import of workerSrc.
    // @ts-expect-error -- pdfjs-dist ships no type declarations for the worker entry
    (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.mjs');
  });

  it('extracts lines with positions', async () => {
    const lines = await extractPdfLines(blob(chordsPdf));
    expect(lines.map((l) => [l.page, l.items.map((i) => i.str).join('|')])).toEqual([
      [1, 'Refrén:'],
      [1, 'G|D'],
      [1, 'Áldjad a nevét'],
      [2, 'Ámen'],
    ]);
    const d = lines[1].items[1];
    expect(d.x).toBeCloseTo(121.5, 1);
    expect(d.width).toBeGreaterThan(5);
  });

  it('extracts plain text with a blank line between pages', async () => {
    expect(await extractPdfText(blob(chordsPdf))).toBe('Refrén:\nG D\nÁldjad a nevét\n\nÁmen');
  });

  it('imports chords as ChordPro', async () => {
    expect(await importChordsFromPdf(blob(chordsPdf))).toBe(
      '{comment: Refrén}\n[G]Áldjad a [D]nevét\nÁmen',
    );
  });

  it('returns an empty string when there are no chord lines', async () => {
    const pdf = buildPdf([[{ s: 'Áldjad a nevét', x: 72, y: 760 }, { s: 'Az Úr a pásztorom', x: 72, y: 746 }]]);
    expect(await importChordsFromPdf(blob(pdf))).toBe('');
  });

  it('rejects unreadable input with a Hungarian message', async () => {
    const bad = blob(new TextEncoder().encode('ez nem egy PDF'));
    await expect(extractPdfText(bad)).rejects.toThrow('A PDF nem olvasható.');
    await expect(importChordsFromPdf(bad)).rejects.toThrow('A PDF nem olvasható.');
  });
});
