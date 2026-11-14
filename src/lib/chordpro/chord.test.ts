import { isChordToken, parseChord, transposeChord, transposeChordText } from './chord';
import { keyPrefersFlats } from './key';

describe('parseChord', () => {
  test.each([
    ['C', { root: 'C', accidental: '', quality: '' }],
    ['F#m7', { root: 'F', accidental: '#', quality: 'm7' }],
    ['Bb/D', { root: 'B', accidental: 'b', quality: '', bass: 'D' }],
    ['Csus4', { root: 'C', accidental: '', quality: 'sus4' }],
    ['G/B', { root: 'G', accidental: '', quality: '', bass: 'B' }],
    ['Am(add9)', { root: 'A', accidental: '', quality: 'm(add9)' }],
    ['Cmaj7', { root: 'C', accidental: '', quality: 'maj7' }],
    ['Bdim', { root: 'B', accidental: '', quality: 'dim' }],
    ['B°', { root: 'B', accidental: '', quality: '°' }],
    ['Cadd9', { root: 'C', accidental: '', quality: 'add9' }],
    ['C#m7b5', { root: 'C', accidental: '#', quality: 'm7b5' }],
    ['G/F#', { root: 'G', accidental: '', quality: '', bass: 'F#' }],
    ['C6/9', { root: 'C', accidental: '', quality: '6/9' }],
    ['E♭', { root: 'E', accidental: 'b', quality: '' }],
    ['Dsus2/A', { root: 'D', accidental: '', quality: 'sus2', bass: 'A' }],
    ['Bbm', { root: 'B', accidental: 'b', quality: 'm' }],
    ['C+', { root: 'C', accidental: '', quality: '+' }],
    ['Am7/G', { root: 'A', accidental: '', quality: 'm7', bass: 'G' }],
    [' D ', { root: 'D', accidental: '', quality: '' }],
  ])('%s', (input, expected) => {
    expect(parseChord(input)).toEqual(expected);
  });

  test.each(['', 'H', 'H7', 'N.C.', 'c', 'am', 'C(', 'C)', 'X', 'Cx', 'G/H'])('%s is not a chord', (s) => {
    expect(parseChord(s)).toBeNull();
  });
});

describe('isChordToken', () => {
  test.each([
    'C', 'F#m7', 'Bb/D', 'Csus4', 'G/B', 'Am(add9)', 'N.C.', 'NC', 'E', 'A', 'Dm', 'Gmaj7',
    'Ebm', 'C2', 'Asus', 'Bb', 'Ab', '(G)', 'D/F#', 'Cmmaj7', 'G7sus4',
  ])('%s is a chord token', (s) => {
    expect(isChordToken(s)).toBe(true);
  });

  // Ordinary (mostly Hungarian) words that must not be taken for chords.
  test.each([
    'Az', 'Ha', 'Be', 'Esz', 'Fel', 'Egy', 'Ez', 'De', 'Csak', 'Add', 'Ami', 'Amin', 'Amen',
    'Ember', 'Fa', 'Dal', 'Dalt', 'Adj', 'Bárány', 'Cél', 'Áldott', 'a', 'az', 'Ego', 'Gyermek',
    'Dicsőség', 'Atyám', 'Emeld', 'Bűn', 'Csodás', 'Elég', 'Gondold', 'Fény', 'x2', 'R:', '1.',
    'Ad', 'Do', 'Bm,', 'Refrén',
  ])('%s is not a chord token', (s) => {
    expect(isChordToken(s)).toBe(false);
  });
});

describe('transposeChord', () => {
  test.each([
    ['C', 2, false, 'D'],
    ['F#m', -1, false, 'Fm'],
    ['Bb/D', 2, false, 'C/E'],
    ['G7', 5, false, 'C7'],
    ['B', 1, false, 'C'], // wrap-around B → C
    ['C', -1, false, 'B'], // wrap-around C → B
    ['A', 3, false, 'C'],
    ['C', 1, false, 'C#'],
    ['C', 1, true, 'Db'],
    ['Am7', 1, true, 'Bbm7'],
    ['Am7', 1, false, 'A#m7'],
    ['Csus4', 7, false, 'Gsus4'],
    ['Am(add9)', 2, false, 'Bm(add9)'],
    ['D/F#', -2, false, 'C/E'],
    ['G/B', 1, true, 'Ab/C'],
    ['E♭', 2, false, 'F'],
    ['C', 12, false, 'C'],
    ['C', 14, false, 'D'],
    ['C', -11, false, 'C#'],
    ['C', 11, false, 'B'],
    ['Cb', 1, false, 'C'],
    ['E#', 0, false, 'E#'], // 0 shift keeps the original spelling
  ])('%s %+d (flats=%s) = %s', (chord, n, flats, expected) => {
    expect(transposeChord(chord, n, flats)).toBe(expected);
  });

  test('unparsable input is returned unchanged', () => {
    expect(transposeChord('N.C.', 2, false)).toBe('N.C.');
    expect(transposeChord('x2', 3, true)).toBe('x2');
    expect(transposeChord('Esz', 3, true)).toBe('Esz');
  });

  test('spelling follows the target key', () => {
    // C → +1 in the context of a song going to Db: flats.
    expect(transposeChord('C', 1, keyPrefersFlats('Db'))).toBe('Db');
    expect(transposeChord('F', 1, keyPrefersFlats('Db'))).toBe('Gb');
    // G → A (+2): sharp key, F#m stays sharp.
    expect(transposeChord('Em', 2, keyPrefersFlats('A'))).toBe('F#m');
    expect(transposeChord('E', 1, keyPrefersFlats('F'))).toBe('F');
    expect(transposeChord('Dm', 1, keyPrefersFlats('F'))).toBe('Ebm');
  });
});

describe('transposeChordText', () => {
  test('transposes each chord token, keeps the rest', () => {
    expect(transposeChordText('G D/F#', 2)).toBe('A E/G#');
    expect(transposeChordText('(Am)', 2)).toBe('(Bm)');
    expect(transposeChordText('N.C.', 2)).toBe('N.C.');
    expect(transposeChordText('C x2', 2)).toBe('D x2');
  });
});
