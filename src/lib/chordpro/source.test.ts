import { parseChordPro } from './parse';
import { sheetKeyGuess, toPlainText, transposeSource } from './source';

describe('transposeSource', () => {
  test('rewrites only chords, preserving everything else byte-for-byte', () => {
    const src =
      '{title: Csodás [kegyelem]}\r\n{key: G}\r\n# [G] megjegyzés\r\n\r\n  [G]Csodás  [D/F#]kegye[Em]lem,  \r\n{c: [x2]}\r\n[C][G]\t[N.C.]vége [*riff]\r\n';
    const expected =
      '{title: Csodás [kegyelem]}\r\n{key: G}\r\n# [G] megjegyzés\r\n\r\n  [A]Csodás  [E/G#]kegye[F#m]lem,  \r\n{c: [x2]}\r\n[D][A]\t[N.C.]vége [*riff]\r\n';
    expect(transposeSource(src, 2)).toBe(expected);
  });

  test('n = 0 and n = 12 return the source unchanged', () => {
    const src = '[G]a\n[A#]b';
    expect(transposeSource(src, 0)).toBe(src);
    expect(transposeSource(src, 12)).toBe(src);
  });

  test('accidentals follow the {key:} directive target key', () => {
    // C → Db (+1): flats.
    expect(transposeSource('{key: C}\n[C]a [F]b [G]c', 1)).toBe('{key: C}\n[Db]a [Gb]b [Ab]c');
    // D → Eb (+1): flats.
    expect(transposeSource('{key: D}\n[D]a [F#m]b', 1)).toBe('{key: D}\n[Eb]a [Gm]b');
    // C → D (+2): sharps.
    expect(transposeSource('{key: C}\n[Am]a [E]b', 2)).toBe('{key: C}\n[Bm]a [F#]b');
  });

  test('baseKey argument wins over directive and accepts Hungarian spelling', () => {
    // Directive says E (+1 → F: flats), argument says Esz (+1 → E: sharps); the argument wins.
    expect(transposeSource('{key: E}\n[C]a', 1, 'Esz')).toBe('{key: E}\n[C#]a');
    // Esz + 1 = E (sharps); Esz - 2 = Db (flats).
    expect(transposeSource('[Eb]a [Bb]b', -2, 'Esz')).toBe('[Db]a [Ab]b');
  });

  test('without any key info the first chord decides', () => {
    expect(transposeSource('[F]a [C]b', 1)).toBe('[F#]a [C#]b'); // F → F# (conventional spelling)
    expect(transposeSource('[G]a [C]b', 1)).toBe('[Ab]a [Db]b'); // G → Ab
    expect(transposeSource('[A]a [D]b', 1)).toBe('[Bb]a [Eb]b'); // A → Bb
    expect(transposeSource('[D]a [G]b', 2)).toBe('[E]a [A]b');
    expect(transposeSource('[E]a [A]b', -1)).toBe('[Eb]a [Ab]b');
  });

  test('negative semitones and wrap-around', () => {
    expect(transposeSource('{key: C}\n[C]a [B]b', -1)).toBe('{key: C}\n[B]a [A#]b');
  });
});

describe('toPlainText', () => {
  test('removes chords and directives, keeps comments and labels', () => {
    const src =
      '{title: Cím}\n{key: G}\n{c: 1. versszak}\n[G]Csodás [D]kegye[Em]lem\nmily [C]édes ez\n\n{soc}\n[C]Refrén sor\n{ci: halkan}\n{eoc}\n\n[G] [D] [Em]\n';
    expect(toPlainText(src)).toBe('1. versszak\nCsodás kegyelem\nmily édes ez\n\nRefrén sor\nhalkan');
  });

  test('CRLF input and empty input', () => {
    expect(toPlainText('[G]egy\r\nkettő')).toBe('egy\nkettő');
    expect(toPlainText('')).toBe('');
  });
});

describe('sheetKeyGuess', () => {
  test('first chord root', () => {
    expect(sheetKeyGuess(parseChordPro('szöveg\n[G/B]a [C]b'))).toBe('G');
    expect(sheetKeyGuess(parseChordPro('[Bb]a'))).toBe('Bb');
  });
  test('minor first chord gives minor key, maj7 does not', () => {
    expect(sheetKeyGuess(parseChordPro('[Am7]a [F]b'))).toBe('Am');
    expect(sheetKeyGuess(parseChordPro('[Cmaj7]a'))).toBe('C');
  });
  test('skips non-chords; null when no chords', () => {
    expect(sheetKeyGuess(parseChordPro('[N.C.]a [D]b'))).toBe('D');
    expect(sheetKeyGuess(parseChordPro('csak szöveg'))).toBeNull();
  });
});
