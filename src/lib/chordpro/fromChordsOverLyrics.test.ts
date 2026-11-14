import type { PdfLine } from '../pdfText';
import {
  chordsOverLyricsFromLines,
  chordsOverLyricsFromText,
  convertPdfLines,
  pdfLineText,
} from './fromChordsOverLyrics';
import { chordsOverLyricsFromLines as fromIndex, chordsOverLyricsFromText as textFromIndex } from '.';

const CW = 6; // synthetic character width in PDF units

/** A PDF line whose items are [text, column] pairs laid out at CW units per character. */
function line(y: number, parts: [string, number][], page = 1): PdfLine {
  return {
    page,
    y,
    items: parts.map(([str, col]) => ({ str, x: 50 + col * CW, width: str.length * CW })),
  };
}

describe('chordsOverLyricsFromLines', () => {
  it('is exported from the chordpro index', () => {
    expect(fromIndex).toBe(chordsOverLyricsFromLines);
    expect(textFromIndex).toBe(chordsOverLyricsFromText);
  });

  it('puts chords at word starts', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['G', 0], ['D', 9]]),
      line(686, [['Áldjad a nevét', 0]]),
    ]);
    expect(out).toBe('[G]Áldjad a [D]nevét');
  });

  it('puts a chord in the middle of a word', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['Em', 3]]),
      // chord slightly right of the character start still snaps to the nearest character
      line(686, [['Áldjad', 0]]),
    ]);
    expect(out).toBe('Áld[Em]jad');
  });

  it('appends chords beyond the end of the lyric with spaces', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['C', 0], ['G', 7], ['D', 10]]),
      line(686, [['Ámen', 0]]),
    ]);
    expect(out).toBe('[C]Ámen   [G]   [D]');
  });

  it('interpolates chord positions inside one text run', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['G         D', 0]]),
      line(686, [['Szent vagy, Uram', 0]]),
    ]);
    expect(out).toBe('[G]Szent vagy[D], Uram');
  });

  it('matches by x even when lyric words are separate items', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['Am', 5]]),
      line(686, [['Jöjj', 0], ['el', 5]]),
    ]);
    expect(out).toBe('Jöjj [Am]el');
  });

  it('emits chord-only lines for consecutive chord lines and a trailing chord line', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['G', 0], ['D', 4], ['Em', 8]]),
      line(686, [['C', 0], ['G', 6]]),
      line(672, [['Dicsérjétek', 0]]),
      line(658, [['C', 0], ['D', 3]]),
    ]);
    expect(out).toBe('[G] [D] [Em]\n[C]Dicsér[G]jétek\n[C] [D]');
  });

  it('turns section headers into comments and stanza gaps into blank lines', () => {
    const out = chordsOverLyricsFromLines([
      line(760, [['1.', 0]]),
      line(746, [['G', 0]]),
      line(732, [['Első sor', 0]]),
      line(718, [['D', 0]]),
      line(704, [['Második sor', 0]]),
      // stanza gap (40 units vs. normal 14)
      line(664, [['Em', 0]]),
      line(650, [['Harmadik sor', 0]]),
      line(636, [['Refrén:', 0]]),
      line(622, [['C', 0]]),
      line(608, [['Ámen', 0]]),
    ]);
    expect(out).toBe(
      [
        '{comment: 1.}',
        '[G]Első sor',
        '[D]Második sor',
        '',
        '[Em]Harmadik sor',
        '',
        '{comment: Refrén}',
        '[C]Ámen',
      ].join('\n'),
    );
  });

  it('handles a label followed by chords ("Intro: G D")', () => {
    const out = chordsOverLyricsFromLines([
      line(700, [['Intro:', 0], ['G', 8], ['D', 11]]),
      line(686, [['G', 0]]),
      line(672, [['Áldjad a nevét', 0]]),
    ]);
    expect(out).toBe('{comment: Intro}\n[G] [D]\n[G]Áldjad a nevét');
  });

  it('does not take Hungarian lyric words for chords', () => {
    const lines = [
      line(700, [['Áldjad a nevét', 0]]),
      line(686, [['Az Úr a pásztorom', 0]]),
      line(672, [['Be fel Dal Ami', 0]]),
    ];
    const res = convertPdfLines(lines);
    expect(res.chordLines).toBe(0);
    expect(res.text).toBe('Áldjad a nevét\nAz Úr a pásztorom\nBe fel Dal Ami');
  });

  it('does not merge a chord line with a lyric line on the next page', () => {
    const out = chordsOverLyricsFromLines([
      line(100, [['G', 0], ['D', 4]], 1),
      line(760, [['Új oldal', 0]], 2),
    ]);
    expect(out).toBe('[G] [D]\nÚj oldal');
  });

  it('passes through other lines (title, lyrics without chords)', () => {
    const res = convertPdfLines([
      line(760, [['Nagy az Isten', 0]]),
      line(746, [['A', 0], ['E', 8]]),
      line(732, [['Nagy az Úr', 0]]),
      line(718, [['csak szöveg', 0]]),
    ]);
    expect(res.chordLines).toBe(1);
    expect(res.text).toBe('Nagy az Isten\n[A]Nagy az [E]Úr\ncsak szöveg');
  });
});

describe('pdfLineText', () => {
  it('inserts a space at word gaps and joins touching runs', () => {
    expect(pdfLineText(line(700, [['Szent', 0], ['vagy', 6]]))).toBe('Szent vagy');
    expect(pdfLineText(line(700, [['Sze', 0], ['nt', 3]]))).toBe('Szent');
  });
});

describe('chordsOverLyricsFromText', () => {
  it('aligns chords by column', () => {
    const src = ['G        D', 'Áldjad a nevét', '  Em    C', 'Szent vagy, Uram'].join('\n');
    expect(chordsOverLyricsFromText(src)).toBe('[G]Áldjad a [D]nevét\nSz[Em]ent va[C]gy, Uram');
  });

  it('handles beyond-end chords, sections, blank lines and labels', () => {
    const src = [
      'Intro: G D Em',
      '',
      'Vers 1',
      'G          D',
      'Ámen',
      '',
      '',
      'R:',
      'C   G',
      'Dicsérjétek',
      'Am  F',
    ].join('\r\n');
    expect(chordsOverLyricsFromText(src)).toBe(
      [
        '{comment: Intro}',
        '[G] [D] [Em]',
        '',
        '{comment: Vers 1}',
        '[G]Ámen       [D]',
        '',
        '{comment: R}',
        '[C]Dics[G]érjétek',
        '[Am] [F]',
      ].join('\n'),
    );
  });

  it('keeps lyrics-only text unchanged', () => {
    expect(chordsOverLyricsFromText('Áldjad a nevét\nAz Úr a pásztorom\n')).toBe(
      'Áldjad a nevét\nAz Úr a pásztorom',
    );
  });

  it('snaps a chord left of indented lyrics to the first letter', () => {
    expect(chordsOverLyricsFromText('G\n   Ámen')).toBe('[G]Ámen');
  });
});
