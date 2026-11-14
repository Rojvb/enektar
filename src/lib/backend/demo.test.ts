import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { createDemoBackend, DEMO_EDITOR_KEY, DEMO_IDB_NAME, DEMO_IDB_STORE, DEMO_STORAGE_KEY } from './demo';
import { BackendError } from './types';
import type { Backend, SongInput } from './types';

let urlCounter = 0;
const revoke = vi.fn();

beforeEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
  urlCounter = 0;
  revoke.mockClear();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: () => `blob:test/${++urlCounter}`,
  });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: revoke });
});

function pdf(content = '%PDF-1.4 test'): File {
  return new File([content], 'test.pdf', { type: 'application/pdf' });
}

function input(overrides: Partial<SongInput> = {}): SongInput {
  return {
    title: 'Próba ének',
    tempo: 'gyors',
    key: 'C',
    notes: null,
    link: null,
    chordpro: '[C]Próba [G]szöveg',
    searchText: 'proba szoveg',
    tagIds: [],
    ...overrides,
  };
}

function storedFileKeys(): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DEMO_IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DEMO_IDB_STORE);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const get = db.transaction(DEMO_IDB_STORE, 'readonly').objectStore(DEMO_IDB_STORE).getAllKeys();
      get.onsuccess = () => {
        db.close();
        resolve((get.result as string[]).sort());
      };
      get.onerror = () => reject(get.error);
    };
  });
}

async function editorBackend(): Promise<Backend> {
  const b = createDemoBackend();
  await b.signIn('demo');
  return b;
}

async function expectCode(p: Promise<unknown>, code: string) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(BackendError);
  expect((err as BackendError).code).toBe(code);
  expect((err as BackendError).message).not.toBe('');
}

describe('demo backend: seed', () => {
  it('seeds songs, tags and a setlist on first run and persists them', async () => {
    const b = createDemoBackend();
    const songs = await b.listSongs();
    expect(songs.length).toBe(8);
    expect(songs.some((s) => s.tempo === 'gyors')).toBe(true);
    expect(songs.some((s) => s.tempo === 'lassu')).toBe(true);
    expect(songs.filter((s) => s.chordpro?.includes('{comment: Refrén}')).length).toBeGreaterThan(3);
    // Sorted with Hungarian collation.
    const titles = songs.map((s) => s.title);
    expect(titles).toEqual([...titles].sort((a, c) => a.localeCompare(c, 'hu')));

    expect((await b.listTags()).map((t) => t.name).sort()).toEqual(['Húsvét', 'Karácsony', 'Úrvacsora'].sort());
    expect(songs.some((s) => s.tags.length > 0)).toBe(true);

    const setlists = await b.listSetlists();
    expect(setlists).toHaveLength(1);
    expect(setlists[0].name).toBe('Vasárnapi alkalom');
    expect(setlists[0].items).toHaveLength(4);
    expect(setlists[0].items.filter((i) => i.transpose === 2)).toHaveLength(1);
    for (const item of setlists[0].items) {
      expect(songs.some((s) => s.id === item.songId)).toBe(true);
    }

    expect(localStorage.getItem(DEMO_STORAGE_KEY)).not.toBeNull();
  });

  it('seed search text is normalized', async () => {
    const songs = await createDemoBackend().listSongs();
    const withText = songs.filter((s) => s.searchText);
    expect(withText.length).toBeGreaterThan(0);
    for (const s of withText) {
      expect(s.searchText).not.toMatch(/[A-ZáéíóöőúüűÁÉÍÓÖŐÚÜŰ[\]{}]/);
    }
  });

  it('works with in-memory data when localStorage is unavailable', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const spySet = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      const b = createDemoBackend();
      await b.signIn('demo');
      const s = await b.saveSong(input(), {});
      expect(await b.getSong(s.id)).not.toBeNull();
    } finally {
      spy.mockRestore();
      spySet.mockRestore();
    }
  });
});

describe('demo backend: auth', () => {
  it('rejects writes when not logged in', async () => {
    const b = createDemoBackend();
    const [song] = await b.listSongs();
    const [setlist] = await b.listSetlists();
    await expectCode(b.saveSong(input(), {}), 'forbidden');
    await expectCode(b.deleteSong(song.id), 'forbidden');
    await expectCode(b.createTag('Új címke'), 'forbidden');
    await expectCode(b.saveSetlist({ name: 'X', date: null }), 'forbidden');
    await expectCode(b.setSetlistItems(setlist.id, []), 'forbidden');
    await expectCode(b.deleteSetlist(setlist.id), 'forbidden');
    expect(await b.getSong(song.id)).not.toBeNull();
  });

  it('signs in with "demo", notifies listeners, persists, signs out', async () => {
    const b = createDemoBackend();
    const events: boolean[] = [];
    const off = b.onAuthChange((v) => events.push(v));

    await expectCode(b.signIn('rossz'), 'wrong-password');
    expect(await b.isEditor()).toBe(false);

    await b.signIn('demo');
    expect(await b.isEditor()).toBe(true);
    expect(localStorage.getItem(DEMO_EDITOR_KEY)).toBe('1');
    expect(await createDemoBackend().isEditor()).toBe(true);

    await b.signOut();
    expect(await b.isEditor()).toBe(false);
    off();
    await b.signIn('demo');
    expect(events).toEqual([true, false]);
  });
});

describe('demo backend: songs', () => {
  it('creates, edits and deletes a song (persisted)', async () => {
    const b = await editorBackend();
    const tag = (await b.listTags())[0];
    const created = await b.saveSong(input({ title: '  Új ének  ', tagIds: [tag.id, tag.id, 'missing'] }), {});
    expect(created.title).toBe('Új ének');
    expect(created.tags).toEqual([tag]);
    expect(created.lyricsPdfPath).toBeNull();
    expect(created.createdAt).toBe(created.updatedAt);

    const reloaded = createDemoBackend();
    expect((await reloaded.getSong(created.id))?.title).toBe('Új ének');

    const edited = await b.saveSong(
      input({ id: created.id, title: 'Átírt ének', tempo: 'lassu', key: 'D', tagIds: [] }),
      {},
    );
    expect(edited.id).toBe(created.id);
    expect(edited.tempo).toBe('lassu');
    expect(edited.tags).toEqual([]);
    expect(edited.createdAt).toBe(created.createdAt);
    expect((await b.listSongs()).filter((s) => s.id === created.id)).toHaveLength(1);

    await b.deleteSong(created.id);
    expect(await b.getSong(created.id)).toBeNull();
    expect(await createDemoBackend().getSong(created.id)).toBeNull();
  });

  it('validates input', async () => {
    const b = await editorBackend();
    await expectCode(b.saveSong(input({ title: '   ' }), {}), 'invalid');
    await expectCode(b.saveSong(input({ id: 'nope' }), {}), 'not-found');
  });

  it('stores, keeps, replaces and removes PDFs', async () => {
    const b = await editorBackend();
    const s1 = await b.saveSong(input(), { lyricsPdf: pdf(), chordsPdf: pdf() });
    expect(s1.lyricsPdfPath).toMatch(new RegExp(`^${s1.id}/lyrics-\\d+.*\\.pdf$`));
    expect(s1.chordsPdfPath).toMatch(new RegExp(`^${s1.id}/chords-\\d+.*\\.pdf$`));
    expect(b.fileUrl(s1.lyricsPdfPath!)).toMatch(/^blob:/);
    expect(await storedFileKeys()).toEqual([s1.chordsPdfPath, s1.lyricsPdfPath].sort());

    // undefined keeps the existing file
    const s2 = await b.saveSong(input({ id: s1.id, title: 'Más' }), {});
    expect(s2.lyricsPdfPath).toBe(s1.lyricsPdfPath);
    expect(s2.chordsPdfPath).toBe(s1.chordsPdfPath);

    // File replaces
    const oldUrl = b.fileUrl(s1.lyricsPdfPath!);
    const s3 = await b.saveSong(input({ id: s1.id }), { lyricsPdf: pdf('%PDF-1.4 new') });
    expect(s3.lyricsPdfPath).not.toBe(s1.lyricsPdfPath);
    expect(s3.chordsPdfPath).toBe(s1.chordsPdfPath);
    expect(b.fileUrl(s1.lyricsPdfPath!)).toBe('');
    expect(revoke).toHaveBeenCalledWith(oldUrl);
    expect(await storedFileKeys()).toEqual([s3.chordsPdfPath, s3.lyricsPdfPath].sort());

    // null removes
    const s4 = await b.saveSong(input({ id: s1.id }), { chordsPdf: null });
    expect(s4.chordsPdfPath).toBeNull();
    expect(s4.lyricsPdfPath).toBe(s3.lyricsPdfPath);
    expect(await storedFileKeys()).toEqual([s3.lyricsPdfPath]);

    // A fresh instance resolves the URL after getSong / listSongs.
    const fresh = createDemoBackend();
    expect(fresh.fileUrl(s4.lyricsPdfPath!)).toBe('');
    await fresh.getSong(s1.id);
    expect(fresh.fileUrl(s4.lyricsPdfPath!)).toMatch(/^blob:/);
    const fresh2 = createDemoBackend();
    await fresh2.listSongs();
    expect(fresh2.fileUrl(s4.lyricsPdfPath!)).toMatch(/^blob:/);

    // Deleting the song removes its files.
    await b.deleteSong(s1.id);
    expect(await storedFileKeys()).toEqual([]);
  });

  it('removes a deleted song from setlist items', async () => {
    const b = await editorBackend();
    const [setlist] = await b.listSetlists();
    const target = setlist.items[1].songId;
    await b.deleteSong(target);
    const after = await b.getSetlist(setlist.id);
    expect(after?.items).toHaveLength(3);
    expect(after?.items.some((i) => i.songId === target)).toBe(false);
    expect((await createDemoBackend().getSetlist(setlist.id))?.items).toHaveLength(3);
  });
});

describe('demo backend: tags', () => {
  it('dedupes tag names case-insensitively and trims', async () => {
    const b = await editorBackend();
    const existing = (await b.listTags()).find((t) => t.name === 'Karácsony')!;
    expect(await b.createTag('karácsony')).toEqual(existing);
    expect(await b.createTag('  KARÁCSONY ')).toEqual(existing);

    const bojt = await b.createTag('  Böjt  ');
    expect(bojt.name).toBe('Böjt');
    expect(await b.createTag('BÖJT')).toEqual(bojt);
    expect((await b.listTags()).filter((t) => t.name === 'Böjt')).toHaveLength(1);
    await expectCode(b.createTag('   '), 'invalid');
  });

  it('deleting a tag removes it from songs', async () => {
    const b = await editorBackend();
    const tag = (await b.listTags()).find((t) => t.name === 'Karácsony')!;
    expect((await b.listSongs()).some((s) => s.tags.some((t) => t.id === tag.id))).toBe(true);
    await b.deleteTag(tag.id);
    expect((await b.listTags()).some((t) => t.id === tag.id)).toBe(false);
    expect((await b.listSongs()).some((s) => s.tags.some((t) => t.id === tag.id))).toBe(false);
  });
});

describe('demo backend: setlists', () => {
  it('creates, renames, reorders, transposes (persisted) and deletes', async () => {
    const b = await editorBackend();
    const songs = await b.listSongs();
    const created = await b.saveSetlist({ name: ' Karácsonyi est ', date: '2026-12-24' });
    expect(created.name).toBe('Karácsonyi est');
    expect(created.items).toEqual([]);

    await b.setSetlistItems(created.id, [
      { songId: songs[0].id, transpose: 0 },
      { songId: songs[1].id, transpose: 3 },
      { songId: songs[2].id, transpose: -2 },
    ]);
    // reorder + change transpose
    await b.setSetlistItems(created.id, [
      { songId: songs[2].id, transpose: -2 },
      { songId: songs[0].id, transpose: 5 },
      { songId: songs[1].id, transpose: 3 },
    ]);
    const expected = [
      { songId: songs[2].id, transpose: -2 },
      { songId: songs[0].id, transpose: 5 },
      { songId: songs[1].id, transpose: 3 },
    ];
    expect((await b.getSetlist(created.id))?.items).toEqual(expected);
    expect((await createDemoBackend().getSetlist(created.id))?.items).toEqual(expected);

    // Newest date first.
    expect((await b.listSetlists()).map((s) => s.name)).toEqual(['Karácsonyi est', 'Vasárnapi alkalom']);

    const renamed = await b.saveSetlist({ id: created.id, name: 'Szenteste', date: null });
    expect(renamed.name).toBe('Szenteste');
    expect(renamed.date).toBeNull();
    expect(renamed.items).toEqual(expected);

    await b.deleteSetlist(created.id);
    expect(await b.getSetlist(created.id)).toBeNull();
  });

  it('clamps transpose and drops unknown songs', async () => {
    const b = await editorBackend();
    const [song] = await b.listSongs();
    const [setlist] = await b.listSetlists();
    await b.setSetlistItems(setlist.id, [
      { songId: song.id, transpose: 15 },
      { songId: 'missing', transpose: 0 },
    ]);
    expect((await b.getSetlist(setlist.id))?.items).toEqual([{ songId: song.id, transpose: 11 }]);
    await expectCode(b.setSetlistItems('missing', []), 'not-found');
  });

  it('returned objects are copies', async () => {
    const b = await editorBackend();
    const [setlist] = await b.listSetlists();
    setlist.items.pop();
    expect((await b.getSetlist(setlist.id))?.items).toHaveLength(4);
  });
});
