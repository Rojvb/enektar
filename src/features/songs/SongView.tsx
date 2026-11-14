import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { backend } from '../../lib/backend';
import type { Song } from '../../lib/backend';
import { useViewMode } from '../../lib/viewMode';
import type { ViewMode } from '../../lib/viewMode';
import { ChordSheet } from '../../components/ChordSheet';
import { KeyControl } from '../../components/KeyControl';
import { Chip } from '../../components/Chip';
import { TempoBadge } from '../../components/TempoBadge';
import { keyDisplay, songBaseKey } from './songKey';
import './songs.css';

export interface SongViewProps {
  song: Song;
  /** Semitone offset, −11..11 (controlled). */
  transpose: number;
  onTransposeChange: (value: number) => void;
  /** Rendered under the title/meta row (e.g. editor actions, play-through navigation). */
  headerExtra?: ReactNode;
}

interface PdfLink {
  label: string;
  url: string;
  primary: boolean;
}

/** Song content: title, meta, PDF buttons, ChordPro sheet with chords toggle and key control, notes, link. */
export function SongView({ song, transpose, onTransposeChange, headerExtra }: SongViewProps) {
  const [mode] = useViewMode();
  const baseKey = useMemo(() => songBaseKey(song), [song]);
  const keyText = keyDisplay(baseKey, transpose);

  const pdfs: PdfLink[] = [];
  const lyricsUrl = song.lyricsPdfPath ? backend.fileUrl(song.lyricsPdfPath) : '';
  const chordsUrl = song.chordsPdfPath ? backend.fileUrl(song.chordsPdfPath) : '';
  if (chordsUrl) pdfs.push({ label: 'Akkordok (PDF)', url: chordsUrl, primary: mode === 'gitaros' });
  if (lyricsUrl) pdfs.push({ label: 'Szöveg (PDF)', url: lyricsUrl, primary: mode === 'enekes' });
  pdfs.sort((a, b) => Number(b.primary) - Number(a.primary));

  return (
    <article className="song-view">
      <h1 className="song-view__title">{song.title}</h1>
      <div className="song-view__meta">
        <TempoBadge tempo={song.tempo} />
        {song.tags.map((t) => (
          <Chip key={t.id}>{t.name}</Chip>
        ))}
        {keyText && <span className="song-view__key">Hangnem: {keyText}</span>}
      </div>

      {headerExtra && <div className="song-view__extra">{headerExtra}</div>}

      {pdfs.length > 0 && (
        <div className="song-view__pdfs">
          {pdfs.map((p) => (
            <a
              key={p.label}
              href={p.url}
              target="_blank"
              rel="noopener"
              className={`btn ${p.primary ? 'btn--primary' : 'btn--secondary'}`}
            >
              {p.label}
            </a>
          ))}
        </div>
      )}

      {song.chordpro ? (
        // Keyed by view mode so the chords toggle resets to the mode's default when it changes.
        <ChordsPanel
          key={mode}
          mode={mode}
          source={song.chordpro}
          baseKey={baseKey}
          transpose={transpose}
          onTransposeChange={onTransposeChange}
        />
      ) : (
        mode === 'gitaros' && (
          <p className="song-view__hint">
            Ehhez az énekhez nincs beírt akkord. Hangnemváltáshoz add meg az akkordokat a szerkesztésnél.
          </p>
        )
      )}

      {song.notes && (
        <div className="song-view__notes">
          <p className="song-view__notes-title">Megjegyzés</p>
          <p className="song-view__notes-text">{song.notes}</p>
        </div>
      )}

      {song.link && (
        <p className="song-view__link">
          <a href={song.link} target="_blank" rel="noopener noreferrer">
            Felvétel meghallgatása
          </a>
        </p>
      )}
    </article>
  );
}

interface ChordsPanelProps {
  mode: ViewMode;
  source: string;
  baseKey: string | null;
  transpose: number;
  onTransposeChange: (value: number) => void;
}

function ChordsPanel({ mode, source, baseKey, transpose, onTransposeChange }: ChordsPanelProps) {
  const [showChords, setShowChords] = useState(mode === 'gitaros');

  return (
    <div className="song-view__sheet">
      <div className="song-view__toolbar">
        <button
          type="button"
          role="switch"
          aria-checked={showChords}
          className="switch"
          onClick={() => setShowChords((v) => !v)}
        >
          <span className="switch__track" aria-hidden="true" />
          Akkordok
        </button>
        {showChords && <KeyControl baseKey={baseKey} value={transpose} onChange={onTransposeChange} />}
      </div>
      <ChordSheet source={source} showChords={showChords} transpose={transpose} baseKey={baseKey} />
    </div>
  );
}
