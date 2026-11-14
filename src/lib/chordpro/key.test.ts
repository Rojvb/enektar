import { keyPrefersFlats, normalizeKey, transposeKey } from './key';

describe('normalizeKey', () => {
  test.each([
    ['C', 'C'],
    ['F#', 'F#'],
    ['Bb', 'Bb'],
    ['B', 'B'], // international B = B natural
    ['Am', 'Am'],
    ['C#m', 'C#m'],
    ['Bbm', 'Bbm'],
    ['Cisz', 'C#'],
    ['Esz', 'Eb'],
    ['Asz', 'Ab'],
    ['Fisz', 'F#'],
    ['Gisz', 'G#'],
    ['Disz', 'D#'],
    ['Gesz', 'Gb'],
    ['Desz', 'Db'],
    ['H', 'B'],
    ['h', 'Bm'],
    ['Hm', 'Bm'],
    ['a', 'Am'],
    ['e', 'Em'],
    ['fisz', 'F#m'],
    ['cisz', 'C#m'],
    ['a-moll', 'Am'],
    ['A-moll', 'Am'],
    ['fisz-moll', 'F#m'],
    ['C-dúr', 'C'],
    ['C dúr', 'C'],
    ['Esz-dúr', 'Eb'],
    ['g-moll', 'Gm'],
    ['  D  ', 'D'],
    ['E♭', 'Eb'],
    ['Es', 'Eb'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeKey(input)).toBe(expected);
  });

  test.each(['', 'X', 'Hesz', 'Csz', 'Asz-mollx', 'Gyors', '?', 'Do'])('%s → null', (input) => {
    expect(normalizeKey(input)).toBeNull();
  });

  test('null/undefined → null', () => {
    expect(normalizeKey(null)).toBeNull();
    expect(normalizeKey(undefined)).toBeNull();
  });
});

describe('transposeKey', () => {
  test.each([
    ['C', 2, 'D'],
    ['Esz', 2, 'F'],
    ['H', 1, 'C'],
    ['fisz', 0, 'F#m'],
    ['fisz', 2, 'G#m'],
    ['a', 3, 'Cm'],
    ['Am', 1, 'Bbm'],
    ['G', 1, 'Ab'],
    ['G', -1, 'F#'],
    ['C', 1, 'Db'],
    ['C', 6, 'F#'],
    ['Bb', 2, 'C'],
    ['C#m', 0, 'C#m'],
    ['C#m', 12, 'C#m'],
    ['B', 1, 'C'],
    ['C', -1, 'B'],
    ['C', 11, 'B'],
    ['C', -11, 'Db'],
    ['Dm', 1, 'Ebm'],
    ['Em', 4, 'G#m'],
    ['Cisz', 0, 'C#'],
    ['A-moll', 2, 'Bm'],
    ['C-dúr', 5, 'F'],
  ])('%s %+d = %s', (key, n, expected) => {
    expect(transposeKey(key, n)).toBe(expected);
  });

  test('unparsable key is returned unchanged', () => {
    expect(transposeKey('valami', 2)).toBe('valami');
    expect(transposeKey('', 2)).toBe('');
  });
});

describe('keyPrefersFlats', () => {
  test.each(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Esz', 'Asz', 'g', 'Abm'])(
    '%s → flats',
    (k) => expect(keyPrefersFlats(k)).toBe(true),
  );
  test.each(['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Am', 'Em', 'F#m', 'C#m', 'H', 'Fisz', null, '', 'xyz'])(
    '%s → sharps',
    (k) => expect(keyPrefersFlats(k)).toBe(false),
  );
});
