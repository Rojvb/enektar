// Supabase implementation of the Backend interface.
// Schema: supabase/migrations/001_init.sql. This is the only module allowed to
// import @supabase/supabase-js.

import { createClient } from '@supabase/supabase-js';
import { BackendError } from './types';
import type {
  Backend,
  Setlist,
  SetlistInput,
  SetlistItem,
  Song,
  SongFiles,
  SongInput,
  Tag,
  Tempo,
} from './types';

const BUCKET = 'pdfs';
const SONG_SELECT = '*, song_tags(tags(*))';
const SETLIST_SELECT = '*, setlist_items(song_id, position, transpose)';

interface TagRow {
  id: string;
  name: string;
}

interface SongRow {
  id: string;
  title: string;
  tempo: Tempo;
  key: string | null;
  notes: string | null;
  link: string | null;
  lyrics_pdf_path: string | null;
  chords_pdf_path: string | null;
  chordpro: string | null;
  search_text: string | null;
  created_at: string;
  updated_at: string;
  song_tags?: { tags: TagRow | null }[] | null;
}

interface SetlistItemRow {
  song_id: string;
  position: number;
  transpose: number;
}

interface SetlistRow {
  id: string;
  name: string;
  date: string | null;
  created_at: string;
  setlist_items?: SetlistItemRow[] | null;
}

interface ErrorLike {
  message?: string;
  code?: string;
  name?: string;
  status?: number | string;
  statusCode?: number | string;
}

/** Maps Supabase / Postgres / storage / network errors to a user-facing BackendError. */
export function toBackendError(err: unknown): BackendError {
  if (err instanceof BackendError) return err;
  const e = (typeof err === 'object' && err !== null ? err : {}) as ErrorLike;
  const message = e.message ?? (typeof err === 'string' ? err : '');
  const status = Number(e.statusCode ?? e.status);
  const cause = { cause: err };

  if (
    e.name === 'AuthRetryableFetchError' ||
    /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(message)
  ) {
    return new BackendError('network', undefined, cause);
  }
  if (/invalid login credentials/i.test(message)) {
    return new BackendError('wrong-password', undefined, cause);
  }
  if (
    e.code === '42501' ||
    e.code === 'PGRST301' ||
    status === 401 ||
    status === 403 ||
    /row-level security|permission denied|jwt/i.test(message)
  ) {
    return new BackendError('forbidden', undefined, cause);
  }
  if (e.code === 'PGRST116' || status === 404) {
    return new BackendError('not-found', undefined, cause);
  }
  if (e.code === '23505') return new BackendError('invalid', 'Már létezik ilyen nevű elem.', cause);
  if (e.code === '23503') return new BackendError('invalid', 'A hivatkozott elem már nem létezik.', cause);
  if (e.code === '23514' || e.code === '22P02' || e.code === '23502') {
    return new BackendError('invalid', undefined, cause);
  }
  return new BackendError('unknown', undefined, cause);
}

function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw toBackendError(res.error);
  return res.data;
}

/** Runs `fn`, converting anything thrown into a BackendError. */
async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw toBackendError(e);
  }
}

const byTitle = (a: Song, b: Song) => a.title.localeCompare(b.title, 'hu');
const byName = (a: Tag, b: Tag) => a.name.localeCompare(b.name, 'hu');

function toSong(r: SongRow): Song {
  return {
    id: r.id,
    title: r.title,
    tempo: r.tempo,
    key: r.key,
    notes: r.notes,
    link: r.link,
    lyricsPdfPath: r.lyrics_pdf_path,
    chordsPdfPath: r.chords_pdf_path,
    chordpro: r.chordpro,
    searchText: r.search_text ?? '',
    tags: (r.song_tags ?? [])
      .map((st) => st.tags)
      .filter((t): t is TagRow => !!t)
      .map((t) => ({ id: t.id, name: t.name }))
      .sort(byName),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toSetlist(r: SetlistRow): Setlist {
  return {
    id: r.id,
    name: r.name,
    date: r.date,
    createdAt: r.created_at,
    items: [...(r.setlist_items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({ songId: i.song_id, transpose: i.transpose })),
  };
}

function clampTranspose(n: number): number {
  const t = Math.trunc(Number.isFinite(n) ? n : 0);
  return Math.max(-11, Math.min(11, t));
}

export function createSupabaseBackend(url: string, anonKey: string, editorEmail: string): Backend {
  const client = createClient(url, anonKey);
  const storage = () => client.storage.from(BUCKET);

  const requireEditor = async () => {
    const { data } = await client.auth.getSession();
    if (!data.session) throw new BackendError('forbidden');
  };

  /** Best-effort storage cleanup; failures leave harmless orphans. */
  const removeFiles = async (paths: (string | null | undefined)[]) => {
    const list = paths.filter((p): p is string => !!p);
    if (list.length === 0) return;
    try {
      await storage().remove(list);
    } catch {
      // ignore
    }
  };

  const fetchSong = async (id: string): Promise<Song | null> => {
    const row = check(
      await client.from('songs').select(SONG_SELECT).eq('id', id).maybeSingle(),
    ) as unknown as SongRow | null;
    return row ? toSong(row) : null;
  };

  const fetchSetlist = async (id: string): Promise<Setlist | null> => {
    const row = check(
      await client.from('setlists').select(SETLIST_SELECT).eq('id', id).maybeSingle(),
    ) as unknown as SetlistRow | null;
    return row ? toSetlist(row) : null;
  };

  const uploadFile = async (
    songId: string,
    kind: 'lyrics' | 'chords',
    change: File | null | undefined,
    current: string | null,
    created: string[],
  ): Promise<string | null> => {
    if (change === undefined) return current;
    if (change === null) return null;
    const path = `${songId}/${kind}-${Date.now()}.pdf`;
    check(await storage().upload(path, change, { contentType: 'application/pdf', upsert: false }));
    created.push(path);
    return path;
  };

  return {
    listSongs: () =>
      guard(async () => {
        const rows = check(
          await client.from('songs').select(SONG_SELECT).order('title'),
        ) as unknown as SongRow[];
        return rows.map(toSong).sort(byTitle);
      }),

    getSong: (id) => guard(() => fetchSong(id)),

    saveSong: (input: SongInput, files: SongFiles) =>
      guard(async () => {
        await requireEditor();
        const title = input.title.trim();
        if (!title) throw new BackendError('invalid', 'A cím megadása kötelező.');

        let existing: { lyrics_pdf_path: string | null; chords_pdf_path: string | null } | null = null;
        if (input.id) {
          existing = check(
            await client
              .from('songs')
              .select('lyrics_pdf_path, chords_pdf_path')
              .eq('id', input.id)
              .maybeSingle(),
          ) as { lyrics_pdf_path: string | null; chords_pdf_path: string | null } | null;
          if (!existing) throw new BackendError('not-found', 'Az ének nem található.');
        }
        const id = input.id ?? crypto.randomUUID();

        const created: string[] = [];
        try {
          const lyricsPath = await uploadFile(id, 'lyrics', files.lyricsPdf, existing?.lyrics_pdf_path ?? null, created);
          const chordsPath = await uploadFile(id, 'chords', files.chordsPdf, existing?.chords_pdf_path ?? null, created);

          const row = {
            title,
            tempo: input.tempo,
            key: input.key,
            notes: input.notes,
            link: input.link,
            chordpro: input.chordpro,
            search_text: input.searchText,
            lyrics_pdf_path: lyricsPath,
            chords_pdf_path: chordsPath,
          };
          if (existing) {
            const updated = check(
              await client.from('songs').update(row).eq('id', id).select('id'),
            ) as { id: string }[];
            if (updated.length === 0) throw new BackendError('not-found', 'Az ének nem található.');
          } else {
            check(await client.from('songs').insert({ id, ...row }));
          }

          // Row saved: from here on, uploaded files belong to it.
          created.length = 0;

          // Old files that were replaced or removed.
          const stale = [existing?.lyrics_pdf_path, existing?.chords_pdf_path].filter(
            (p) => !!p && p !== lyricsPath && p !== chordsPath,
          );
          await removeFiles(stale);
        } catch (e) {
          await removeFiles(created);
          throw e;
        }

        const tagIds = [...new Set(input.tagIds)];
        check(await client.from('song_tags').delete().eq('song_id', id));
        if (tagIds.length > 0) {
          check(
            await client.from('song_tags').insert(tagIds.map((tag_id) => ({ song_id: id, tag_id }))),
          );
        }

        const song = await fetchSong(id);
        if (!song) throw new BackendError('unknown');
        return song;
      }),

    deleteSong: (id) =>
      guard(async () => {
        await requireEditor();
        const row = check(
          await client.from('songs').select('lyrics_pdf_path, chords_pdf_path').eq('id', id).maybeSingle(),
        ) as { lyrics_pdf_path: string | null; chords_pdf_path: string | null } | null;
        if (!row) return;
        // song_tags and setlist_items cascade.
        check(await client.from('songs').delete().eq('id', id));
        await removeFiles([row.lyrics_pdf_path, row.chords_pdf_path]);
      }),

    listTags: () =>
      guard(async () => {
        const rows = check(await client.from('tags').select('id, name').order('name')) as TagRow[];
        return rows.map((t) => ({ id: t.id, name: t.name })).sort(byName);
      }),

    createTag: (name) =>
      guard(async () => {
        await requireEditor();
        const trimmed = name.trim().replace(/\s+/g, ' ');
        if (!trimmed) throw new BackendError('invalid', 'A címke neve nem lehet üres.');
        const lower = trimmed.toLocaleLowerCase('hu');
        const findExisting = async () => {
          const rows = check(await client.from('tags').select('id, name')) as TagRow[];
          return rows.find((t) => t.name.toLocaleLowerCase('hu') === lower) ?? null;
        };
        const found = await findExisting();
        if (found) return { id: found.id, name: found.name };
        const res = await client.from('tags').insert({ name: trimmed }).select('id, name').single();
        if (res.error && (res.error as ErrorLike).code === '23505') {
          // Created concurrently by someone else.
          const again = await findExisting();
          if (again) return { id: again.id, name: again.name };
        }
        const tag = check(res) as TagRow;
        return { id: tag.id, name: tag.name };
      }),

    deleteTag: (id) =>
      guard(async () => {
        await requireEditor();
        check(await client.from('tags').delete().eq('id', id));
      }),

    listSetlists: () =>
      guard(async () => {
        const rows = check(
          await client
            .from('setlists')
            .select(SETLIST_SELECT)
            .order('date', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false }),
        ) as unknown as SetlistRow[];
        return rows.map(toSetlist);
      }),

    getSetlist: (id) => guard(() => fetchSetlist(id)),

    saveSetlist: (input: SetlistInput) =>
      guard(async () => {
        await requireEditor();
        const name = input.name.trim();
        if (!name) throw new BackendError('invalid', 'A lista nevének megadása kötelező.');
        const values = { name, date: input.date || null };
        const query = input.id
          ? client.from('setlists').update(values).eq('id', input.id)
          : client.from('setlists').insert(values);
        const row = check(await query.select(SETLIST_SELECT).single()) as unknown as SetlistRow;
        return toSetlist(row);
      }),

    setSetlistItems: (id, items: SetlistItem[]) =>
      guard(async () => {
        await requireEditor();
        check(await client.from('setlist_items').delete().eq('setlist_id', id));
        if (items.length === 0) return;
        check(
          await client.from('setlist_items').insert(
            items.map((item, position) => ({
              setlist_id: id,
              song_id: item.songId,
              position,
              transpose: clampTranspose(item.transpose),
            })),
          ),
        );
      }),

    deleteSetlist: (id) =>
      guard(async () => {
        await requireEditor();
        check(await client.from('setlists').delete().eq('id', id));
      }),

    fileUrl(path) {
      return storage().getPublicUrl(path).data.publicUrl;
    },

    signIn: (password) =>
      guard(async () => {
        if (!editorEmail) {
          throw new BackendError('config', 'Hiányzik a szerkesztő e-mail címe (VITE_EDITOR_EMAIL).');
        }
        const { error } = await client.auth.signInWithPassword({ email: editorEmail, password });
        if (error) throw toBackendError(error);
      }),

    signOut: () =>
      guard(async () => {
        const { error } = await client.auth.signOut();
        if (error) throw toBackendError(error);
      }),

    isEditor: () =>
      guard(async () => {
        const { data } = await client.auth.getSession();
        return !!data.session;
      }),

    onAuthChange(cb) {
      const { data } = client.auth.onAuthStateChange((_event, session) => cb(!!session));
      return () => data.subscription.unsubscribe();
    },
  };
}
