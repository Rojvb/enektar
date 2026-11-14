import { useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { useData } from '../../data/useData';
import { BackendError } from '../../lib/backend';
import type { Setlist, Song, Tempo } from '../../lib/backend';
import { filterSongs, matchSong } from '../../lib/search';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { Button } from '../../components/Button';
import { toggleSongInSetlist, useActiveSetlist } from '../setlists/activeSetlist';
import './songs.css';

const SECTIONS: { tempo: Tempo; label: string }[] = [
  { tempo: 'gyors', label: 'Gyors' },
  { tempo: 'lassu', label: 'Lassú' },
];

export default function SongListPage() {
  const { songs, tags, setlists, loading, error, reload, setSetlistItems } = useData();
  const { isEditor } = useAuth();
  const [activeId, setActiveId] = useActiveSetlist();
  const [query, setQuery] = useState('');
  const [tempo, setTempo] = useState<Tempo | null>(null);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [busySong, setBusySong] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selectId = useId();

  const active = activeId ? (setlists.find((s) => s.id === activeId) ?? null) : null;

  const results = useMemo(() => {
    let list = filterSongs(songs, query);
    if (tempo) list = list.filter((s) => s.tempo === tempo);
    if (tagFilter.length) list = list.filter((s) => s.tags.some((t) => tagFilter.includes(t.id)));
    return list;
  }, [songs, query, tempo, tagFilter]);

  const toggleTag = (id: string) =>
    setTagFilter((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  async function toggleInSetlist(setlist: Setlist, songId: string) {
    if (busySong) return;
    setBusySong(songId);
    setActionError(null);
    try {
      await setSetlistItems(setlist.id, toggleSongInSetlist(setlist, songId));
    } catch (e) {
      setActionError(e instanceof BackendError ? e.message : 'Nem sikerült módosítani a próbalistát.');
    } finally {
      setBusySong(null);
    }
  }

  if (loading && songs.length === 0) {
    return <p className="page-status">Betöltés…</p>;
  }
  if (error) {
    return (
      <EmptyState
        title={error}
        action={
          <Button variant="primary" onClick={() => void reload()}>
            Újrapróbálás
          </Button>
        }
      />
    );
  }

  const newSongLink = (
    <Link to="/enek/uj" className="btn btn--primary">
      Új ének
    </Link>
  );

  if (songs.length === 0) {
    return <EmptyState title="Még nincs ének" action={isEditor ? newSongLink : undefined} />;
  }

  const filtered = query.trim() !== '' || tempo !== null || tagFilter.length > 0;

  return (
    <div className="song-list-page">
      {isEditor && (
        <div className="list-toolbar">
          <div className="list-toolbar__setlist">
            <label htmlFor={selectId}>Aktív próbalista</label>
            <select id={selectId} value={active?.id ?? ''} onChange={(e) => setActiveId(e.target.value || null)}>
              <option value="">Nincs kiválasztva</option>
              {setlists.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {newSongLink}
        </div>
      )}

      <div className="search">
        <input
          ref={searchRef}
          type="search"
          className="search__input"
          aria-label="Keresés"
          placeholder="Keresés címre vagy szövegre"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="search__clear"
            aria-label="Keresés törlése"
            onClick={() => {
              setQuery('');
              searchRef.current?.focus();
            }}
          >
            ×
          </button>
        )}
      </div>

      <div className="filter-chips" role="group" aria-label="Szűrés">
        <Chip selected={tempo === null} onClick={() => setTempo(null)}>
          Mind
        </Chip>
        {SECTIONS.map((s) => (
          <Chip key={s.tempo} selected={tempo === s.tempo} onClick={() => setTempo(tempo === s.tempo ? null : s.tempo)}>
            {s.label}
          </Chip>
        ))}
        {tags.map((t) => (
          <Chip key={t.id} selected={tagFilter.includes(t.id)} onClick={() => toggleTag(t.id)}>
            {t.name}
          </Chip>
        ))}
      </div>

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {results.length === 0 ? (
        <EmptyState
          title={query.trim() ? `Nincs találat erre: „${query.trim()}”` : 'Nincs a szűrésnek megfelelő ének.'}
        />
      ) : (
        SECTIONS.map((section) => {
          const items = results.filter((s) => s.tempo === section.tempo);
          if (items.length === 0) return null;
          return (
            <section key={section.tempo} className="song-section" aria-label={section.label}>
              <h2 className="song-section__title">
                {section.label} ({items.length})
              </h2>
              <ul className="song-rows">
                {items.map((song) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    query={filtered ? query : ''}
                    setlist={isEditor ? active : null}
                    busy={busySong === song.id}
                    onToggle={toggleInSetlist}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

interface SongRowProps {
  song: Song;
  query: string;
  /** Active setlist when the "+" toggle should show (editors only). */
  setlist: Setlist | null;
  busy: boolean;
  onToggle: (setlist: Setlist, songId: string) => void;
}

function SongRow({ song, query, setlist, busy, onToggle }: SongRowProps) {
  const match = query.trim() ? matchSong(song, query) : null;
  const meta = [song.key, ...song.tags.map((t) => t.name)].filter(Boolean).join(' · ');
  const inList = setlist ? setlist.items.some((i) => i.songId === song.id) : false;

  return (
    <li className="song-row">
      <Link to={`/enek/${song.id}`} className="song-row__link">
        <span className="song-row__title">{song.title}</span>
        {meta && <span className="song-row__meta">{meta}</span>}
        {match?.kind === 'text' && match.snippet && <span className="song-row__snippet">{match.snippet}</span>}
      </Link>
      {setlist && (
        <button
          type="button"
          className={`setlist-toggle${inList ? ' setlist-toggle--in' : ''}`}
          aria-label={`${inList ? 'Eltávolítás' : 'Hozzáadás'}: ${setlist.name}`}
          disabled={busy}
          onClick={() => onToggle(setlist, song.id)}
        >
          <span aria-hidden="true">{inList ? '✓' : '+'}</span>
        </button>
      )}
    </li>
  );
}
