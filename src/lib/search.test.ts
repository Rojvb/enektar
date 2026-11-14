import { filterSongs, matchSong, normalize } from './search';

const song = (title: string, text = '') => ({ title, searchText: normalize(text) });

describe('normalize', () => {
  it('strips Hungarian accents and lowercases', () => {
    expect(normalize('ÁÉÍÓÖŐÚÜŰ áéíóöőúüű')).toBe('aeiooouuu aeiooouuu');
    expect(normalize('Árvíztűrő tükörfúrógép')).toBe('arvizturo tukorfurogep');
  });

  it('collapses and trims whitespace', () => {
    expect(normalize('  Te   vagy\n\ta  fény ')).toBe('te vagy a feny');
  });
});

describe('matchSong', () => {
  it('matches everything on an empty query', () => {
    expect(matchSong(song('Bármi'), '')).toEqual({ kind: 'title' });
    expect(matchSong(song('Bármi'), '   ')).toEqual({ kind: 'title' });
  });

  it('is accent-insensitive in both directions', () => {
    expect(matchSong(song('Örvendj, föld!'), 'orvendj')).toEqual({ kind: 'title' });
    expect(matchSong(song('Orvendj, fold!'), 'ÖRVENDJ föld')).toEqual({ kind: 'title' });
  });

  it('matches lyrics with a snippet', () => {
    const s = song('Te vagy a fény', 'Mikor a vihar tombol, hangod szól a szélben');
    const m = matchSong(s, 'szélben');
    expect(m?.kind).toBe('text');
    expect(m?.snippet).toContain('szelben');
  });

  it('requires all words, each in title or text', () => {
    const s = song('Kenyér és bor', 'emlékezünk rád uram');
    expect(matchSong(s, 'kenyer uram')?.kind).toBe('text');
    expect(matchSong(s, 'kenyer bor')?.kind).toBe('title');
    expect(matchSong(s, 'kenyer karacsony')).toBeNull();
  });

  it('returns null when nothing matches', () => {
    expect(matchSong(song('Új reggel', 'friss kegyelem'), 'csillag')).toBeNull();
  });

  it('builds a ~60 character snippet with ellipses around the match', () => {
    const words = Array.from({ length: 40 }, (_, i) => `szo${i}`).join(' ');
    const s = { title: 'Hosszú', searchText: `${words} kulcsszo ${words}` };
    const m = matchSong(s, 'kulcsszo');
    expect(m?.kind).toBe('text');
    expect(m?.snippet?.startsWith('…')).toBe(true);
    expect(m?.snippet?.endsWith('…')).toBe(true);
    expect(m?.snippet).toContain('kulcsszo');
    expect(m!.snippet!.length).toBeLessThanOrEqual(64);
    expect(m!.snippet!.length).toBeGreaterThan(30);
  });

  it('omits the leading ellipsis when the match is at the start', () => {
    const m = matchSong({ title: 'X', searchText: 'kezdet es folytatas' }, 'kezdet');
    expect(m?.snippet).toBe('kezdet es folytatas');
  });
});

describe('filterSongs', () => {
  const songs = [
    song('Zengjen a dal', 'a fény ragyog'),
    song('Áldjuk őt', 'fény és öröm'),
    song('Fény az éjben'),
    song('Csendes fény'),
    song('Új reggel', 'semmi'),
  ];

  it('ranks title matches first, each group sorted with Hungarian collation', () => {
    expect(filterSongs(songs, 'feny').map((s) => s.title)).toEqual([
      'Csendes fény',
      'Fény az éjben',
      'Áldjuk őt',
      'Zengjen a dal',
    ]);
  });

  it('returns all songs sorted on empty query', () => {
    expect(filterSongs(songs, '').map((s) => s.title)).toEqual([
      'Áldjuk őt',
      'Csendes fény',
      'Fény az éjben',
      'Új reggel',
      'Zengjen a dal',
    ]);
  });
});
