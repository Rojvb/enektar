import { useMemo, useState } from 'react';
import { useData } from '../../data/useData';
import { BackendError } from '../../lib/backend';
import type { Setlist, Tempo } from '../../lib/backend';
import { filterSongs } from '../../lib/search';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { Modal } from '../../components/Modal';
import './setlists.css';

const TEMPOS: { tempo: Tempo; label: string }[] = [
  { tempo: 'gyors', label: 'Gyors' },
  { tempo: 'lassu', label: 'Lassú' },
];

export interface SongPickerProps {
  setlist: Setlist;
  onClose: () => void;
}

/**
 * Sheet for adding songs to a setlist: search, tempo filter, checkbox rows.
 * Selected songs are appended (transpose 0) in the order they were ticked.
 * Render it only while open (selection resets on mount).
 */
export function SongPicker({ setlist, onClose }: SongPickerProps) {
  const { songs, setSetlistItems } = useData();
  const [query, setQuery] = useState('');
  const [tempo, setTempo] = useState<Tempo | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inList = useMemo(() => new Set(setlist.items.map((i) => i.songId)), [setlist.items]);
  const results = useMemo(() => {
    const list = filterSongs(songs, query);
    return tempo ? list.filter((s) => s.tempo === tempo) : list;
  }, [songs, query, tempo]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  async function add() {
    if (busy || selected.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const additions = selected.filter((id) => !inList.has(id)).map((songId) => ({ songId, transpose: 0 }));
      await setSetlistItems(setlist.id, [...setlist.items.map((i) => ({ ...i })), ...additions]);
      onClose();
    } catch (e) {
      setError(e instanceof BackendError ? e.message : 'Nem sikerült módosítani a próbalistát.');
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="Énekek hozzáadása"
      onClose={onClose}
      className="modal--sheet"
      footer={
        <>
          {error && (
            <p className="form-error picker__error" role="alert">
              {error}
            </p>
          )}
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Mégse
          </Button>
          <Button variant="primary" onClick={() => void add()} disabled={busy || selected.length === 0}>
            Hozzáadás ({selected.length})
          </Button>
        </>
      }
    >
      <div className="picker">
        <input
          type="search"
          className="picker__search"
          aria-label="Keresés"
          placeholder="Keresés címre vagy szövegre"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="filter-chips picker__chips" role="group" aria-label="Tempó">
          <Chip selected={tempo === null} onClick={() => setTempo(null)}>
            Mind
          </Chip>
          {TEMPOS.map((t) => (
            <Chip key={t.tempo} selected={tempo === t.tempo} onClick={() => setTempo(tempo === t.tempo ? null : t.tempo)}>
              {t.label}
            </Chip>
          ))}
        </div>
        <ul className="picker__list">
          {results.length === 0 && <li className="picker__empty">Nincs találat.</li>}
          {results.map((song) => {
            const already = inList.has(song.id);
            const meta = [song.key, song.tempo === 'gyors' ? 'Gyors' : 'Lassú'].filter(Boolean).join(' · ');
            return (
              <li key={song.id}>
                <label className={`picker-row${already ? ' picker-row--disabled' : ''}`}>
                  <input
                    type="checkbox"
                    checked={already || selected.includes(song.id)}
                    disabled={already}
                    onChange={() => toggle(song.id)}
                  />
                  <span className="picker-row__text">
                    <span className="picker-row__title">{song.title}</span>
                    <span className="picker-row__meta">
                      {meta}
                      {already && <span className="picker-row__note"> · már a listán</span>}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
