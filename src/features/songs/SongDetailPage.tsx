import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { useData } from '../../data/useData';
import { BackendError } from '../../lib/backend';
import type { Song } from '../../lib/backend';
import { transposeSource } from '../../lib/chordpro';
import { Button } from '../../components/Button';
import { ConfirmModal } from '../../components/Modal';
import { EmptyState } from '../../components/EmptyState';
import { toggleSongInSetlist, useActiveSetlist } from '../setlists/activeSetlist';
import { SongView } from './SongView';
import { fromSuffix, shiftedKey, songBaseKey, toSuffix } from './songKey';
import './songs.css';

export default function SongDetailPage() {
  const { id = '' } = useParams();
  const { songs, loading, error, reload } = useData();
  const song = songs.find((s) => s.id === id);

  let body;
  if (song) {
    // Keyed by id so the local transpose resets when navigating to another song.
    body = <SongDetail key={song.id} song={song} />;
  } else if (loading) {
    body = <p className="page-status">Betöltés…</p>;
  } else if (error) {
    body = (
      <EmptyState
        title={error}
        action={
          <Button variant="primary" onClick={() => void reload()}>
            Újrapróbálás
          </Button>
        }
      />
    );
  } else {
    body = <EmptyState title="Az ének nem található" />;
  }

  return (
    <div className="song-detail-page">
      <Link to="/" className="back-link">
        ← Énekek
      </Link>
      {body}
    </div>
  );
}

function SongDetail({ song }: { song: Song }) {
  const { isEditor } = useAuth();
  const { setlists, saveSong, setSetlistItems } = useData();
  const [activeId] = useActiveSetlist();
  const active = activeId ? (setlists.find((s) => s.id === activeId) ?? null) : null;
  const [transpose, setTranspose] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [listBusy, setListBusy] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const baseKey = songBaseKey(song);
  const targetKey = shiftedKey(baseKey, transpose);
  const inList = active ? active.items.some((i) => i.songId === song.id) : false;

  async function toggleList() {
    if (!active || listBusy) return;
    setListBusy(true);
    setListError(null);
    try {
      await setSetlistItems(active.id, toggleSongInSetlist(active, song.id));
    } catch (e) {
      setListError(e instanceof BackendError ? e.message : 'Nem sikerült módosítani a próbalistát.');
    } finally {
      setListBusy(false);
    }
  }

  async function saveBaseKey() {
    if (!song.chordpro || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveSong(
        {
          id: song.id,
          title: song.title,
          tempo: song.tempo,
          key: targetKey ?? song.key,
          notes: song.notes,
          link: song.link,
          chordpro: transposeSource(song.chordpro, transpose, baseKey),
          searchText: song.searchText,
          tagIds: song.tags.map((t) => t.id),
        },
        {},
      );
      setConfirmOpen(false);
      setTranspose(0);
    } catch (e) {
      setSaveError(e instanceof BackendError ? e.message : 'Nem sikerült a mentés.');
    } finally {
      setSaving(false);
    }
  }

  const confirmMessage =
    baseKey && targetKey
      ? `Az akkordok átíródnak ${baseKey}${fromSuffix(baseKey)} ${targetKey}${toSuffix(targetKey)}, és ez lesz az ének alap hangneme.`
      : `Az akkordok ${transpose > 0 ? '+' : '−'}${Math.abs(transpose)} félhanggal eltolva íródnak át, és ez lesz az ének alap hangneme.`;

  const actions = isEditor ? (
    <div className="detail-actions">
      <Link to={`/enek/${song.id}/szerkesztes`} className="btn btn--secondary">
        Szerkesztés
      </Link>
      {active && (
        <Button
          variant="secondary"
          className={inList ? 'btn--in-list' : undefined}
          disabled={listBusy}
          onClick={() => void toggleList()}
        >
          {inList ? `Benne van: ${active.name}` : 'Hozzáadás a listához'}
        </Button>
      )}
      {transpose !== 0 && song.chordpro && (
        <Button
          variant="secondary"
          onClick={() => {
            setSaveError(null);
            setConfirmOpen(true);
          }}
        >
          Alap hangnem mentése
        </Button>
      )}
      {listError && (
        <p className="form-error" role="alert">
          {listError}
        </p>
      )}
    </div>
  ) : undefined;

  return (
    <>
      <SongView song={song} transpose={transpose} onTransposeChange={setTranspose} headerExtra={actions} />
      <ConfirmModal
        open={confirmOpen}
        title="Alap hangnem mentése"
        message={confirmMessage}
        confirmLabel="Mentés"
        busyLabel="Mentés…"
        busy={saving}
        error={saveError}
        onConfirm={() => void saveBaseKey()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
