import { useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { LoginDialog } from '../../auth/LoginDialog';
import { useData } from '../../data/useData';
import { backend, BackendError } from '../../lib/backend';
import type { Song, Tempo } from '../../lib/backend';
import { toPlainText } from '../../lib/chordpro';
import { normalize } from '../../lib/search';
import { extractPdfText, importChordsFromPdf } from '../../lib/pdfText';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ChordSheet } from '../../components/ChordSheet';
import { ConfirmModal } from '../../components/Modal';
import { EmptyState } from '../../components/EmptyState';
import './songs.css';

/** `undefined` = keep the stored file, `null` = remove it, `File` = replace it. */
type FileChange = File | null | undefined;

const TEMPOS: { value: Tempo; label: string }[] = [
  { value: 'gyors', label: 'Gyors' },
  { value: 'lassu', label: 'Lassú' },
];

export default function SongFormPage() {
  const { id } = useParams();
  const { isEditor, ready } = useAuth();
  const { songs, loading, error, reload } = useData();
  const [loginOpen, setLoginOpen] = useState(false);

  if (!ready) return <p className="page-status">Betöltés…</p>;

  if (!isEditor) {
    return (
      <>
        <EmptyState
          title="A szerkesztéshez lépj be."
          action={
            <Button variant="primary" onClick={() => setLoginOpen(true)}>
              Belépés
            </Button>
          }
        />
        <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
      </>
    );
  }

  if (id) {
    const song = songs.find((s) => s.id === id);
    if (!song) {
      if (loading) return <p className="page-status">Betöltés…</p>;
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
      return (
        <EmptyState
          title="Az ének nem található"
          action={
            <Link to="/" className="btn btn--secondary">
              ← Énekek
            </Link>
          }
        />
      );
    }
    return <SongForm key={song.id} song={song} />;
  }

  return <SongForm key="new" song={null} />;
}

async function fetchStoredFile(path: string): Promise<Blob> {
  const url = backend.fileUrl(path);
  if (!url) throw new Error('File URL not available');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

/** Text of the PDF that will be stored after saving ('' when none or extraction fails). */
async function pdfTextFor(change: FileChange, storedPath: string | null): Promise<string> {
  try {
    if (change instanceof File) return await extractPdfText(change);
    if (change === undefined && storedPath) return await extractPdfText(await fetchStoredFile(storedPath));
  } catch (e) {
    console.warn('PDF text extraction failed', e);
  }
  return '';
}

const orNull = (s: string): string | null => (s.trim() ? s.trim() : null);

interface FieldErrors {
  title?: string;
  tempo?: string;
}

function SongForm({ song }: { song: Song | null }) {
  const navigate = useNavigate();
  const { tags, saveSong, deleteSong, createTag } = useData();

  const [title, setTitle] = useState(song?.title ?? '');
  const [tempo, setTempo] = useState<Tempo | null>(song?.tempo ?? null);
  const [key, setKey] = useState(song?.key ?? '');
  const [tagIds, setTagIds] = useState<string[]>(song?.tags.map((t) => t.id) ?? []);
  const [newTag, setNewTag] = useState('');
  const [tagBusy, setTagBusy] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);
  const [lyricsPdf, setLyricsPdf] = useState<FileChange>(undefined);
  const [chordsPdf, setChordsPdf] = useState<FileChange>(undefined);
  const [chordpro, setChordpro] = useState(song?.chordpro ?? '');
  const [showPreview, setShowPreview] = useState(true);
  const [notes, setNotes] = useState(song?.notes ?? '');
  const [link, setLink] = useState(song?.link ?? '');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const tempoRef = useRef<HTMLInputElement>(null);
  const ids = {
    title: useId(),
    titleErr: useId(),
    tempoErr: useId(),
    key: useId(),
    newTag: useId(),
    chordpro: useId(),
    chordproHelp: useId(),
    notes: useId(),
    link: useId(),
  };

  const storedLyrics = song?.lyricsPdfPath ?? null;
  const storedChords = song?.chordsPdfPath ?? null;
  const canImport = chordsPdf instanceof File || (chordsPdf === undefined && !!storedChords);

  function toggleTag(id: string) {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  }

  async function addTag() {
    const name = newTag.trim();
    if (!name || tagBusy) return;
    setTagBusy(true);
    setTagError(null);
    try {
      const tag = await createTag(name);
      setTagIds((prev) => (prev.includes(tag.id) ? prev : [...prev, tag.id]));
      setNewTag('');
    } catch (e) {
      setTagError(e instanceof BackendError ? e.message : 'Nem sikerült létrehozni a címkét.');
    } finally {
      setTagBusy(false);
    }
  }

  function applyImport(text: string) {
    setChordpro(text);
    setPendingImport(null);
    setImportMsg({ kind: 'info', text: 'Ellenőrizd az átvett akkordokat mentés előtt.' });
  }

  async function importChords() {
    if (importBusy) return;
    setImportBusy(true);
    setImportMsg(null);
    try {
      const blob = chordsPdf instanceof File ? chordsPdf : await fetchStoredFile(storedChords ?? '');
      const text = await importChordsFromPdf(blob);
      if (!text.trim()) {
        setImportMsg({
          kind: 'error',
          text: 'Nem találtam akkordokat ebben a PDF-ben (lehet, hogy beszkennelt kép).',
        });
      } else if (chordpro.trim()) {
        setPendingImport(text);
      } else {
        applyImport(text);
      }
    } catch (e) {
      console.warn('Chord import failed', e);
      setImportMsg({ kind: 'error', text: 'Nem sikerült beolvasni a PDF-et.' });
    } finally {
      setImportBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: FieldErrors = {};
    if (!title.trim()) next.title = 'Add meg az ének címét.';
    if (!tempo) next.tempo = 'Válaszd ki a tempót.';
    setErrors(next);
    if (next.title) {
      titleRef.current?.focus();
      return;
    }
    if (next.tempo || !tempo) {
      tempoRef.current?.focus();
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const [lyricsText, chordsText] = await Promise.all([
        pdfTextFor(lyricsPdf, storedLyrics),
        pdfTextFor(chordsPdf, storedChords),
      ]);
      const sheet = orNull(chordpro);
      const searchText = normalize(
        [title.trim(), lyricsText, chordsText, sheet ? toPlainText(sheet) : ''].join('\n'),
      );
      const saved = await saveSong(
        {
          id: song?.id,
          title: title.trim(),
          tempo,
          key: orNull(key),
          notes: orNull(notes),
          link: orNull(link),
          chordpro: sheet,
          searchText,
          tagIds,
        },
        { lyricsPdf, chordsPdf },
      );
      navigate(`/enek/${saved.id}`, { replace: true });
    } catch (err) {
      setSaveError(err instanceof BackendError ? err.message : 'Nem sikerült a mentés. Próbáld újra.');
      setSaving(false);
    }
  }

  async function remove() {
    if (!song || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteSong(song.id);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err instanceof BackendError ? err.message : 'Nem sikerült a törlés.');
      setDeleting(false);
    }
  }

  return (
    <div className="song-form-page">
      <Link to={song ? `/enek/${song.id}` : '/'} className="back-link">
        {song ? '← Vissza az énekhez' : '← Énekek'}
      </Link>
      <h1 className="page-title">{song ? 'Ének szerkesztése' : 'Új ének'}</h1>

      <form className="song-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={ids.title} className="field__label">
            Cím*
          </label>
          <input
            ref={titleRef}
            id={ids.title}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? ids.titleErr : undefined}
            required
          />
          {errors.title && (
            <p id={ids.titleErr} className="form-error">
              {errors.title}
            </p>
          )}
        </div>

        <fieldset className="field" aria-describedby={errors.tempo ? ids.tempoErr : undefined}>
          <legend className="field__label">Tempó*</legend>
          <div className="segmented">
            {TEMPOS.map((t, i) => (
              <label key={t.value} className={`segmented__item${tempo === t.value ? ' is-checked' : ''}`}>
                <input
                  ref={i === 0 ? tempoRef : undefined}
                  type="radio"
                  name="tempo"
                  className="visually-hidden"
                  value={t.value}
                  checked={tempo === t.value}
                  onChange={() => setTempo(t.value)}
                />
                {t.label}
              </label>
            ))}
          </div>
          {errors.tempo && (
            <p id={ids.tempoErr} className="form-error">
              {errors.tempo}
            </p>
          )}
        </fieldset>

        <div className="field">
          <label htmlFor={ids.key} className="field__label">
            Hangnem
          </label>
          <input
            id={ids.key}
            type="text"
            className="field__input--short"
            placeholder="G"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            autoCapitalize="off"
          />
        </div>

        <fieldset className="field">
          <legend className="field__label">Címkék</legend>
          {tags.length > 0 && (
            <div className="tag-chips">
              {tags.map((t) => (
                <Chip key={t.id} selected={tagIds.includes(t.id)} onClick={() => toggleTag(t.id)}>
                  {t.name}
                </Chip>
              ))}
            </div>
          )}
          <div className="inline-add">
            <label htmlFor={ids.newTag} className="visually-hidden">
              Új címke
            </label>
            <input
              id={ids.newTag}
              type="text"
              placeholder="Új címke"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void addTag();
                }
              }}
            />
            <Button onClick={() => void addTag()} disabled={tagBusy || !newTag.trim()}>
              Hozzáadás
            </Button>
          </div>
          {tagError && (
            <p className="form-error" role="alert">
              {tagError}
            </p>
          )}
        </fieldset>

        <FileField label="Szöveg PDF" storedPath={storedLyrics} change={lyricsPdf} onChange={setLyricsPdf} />

        <FileField
          label="Akkordos PDF"
          storedPath={storedChords}
          change={chordsPdf}
          onChange={(c) => {
            setChordsPdf(c);
            setImportMsg(null);
          }}
          extra={
            (canImport || importMsg) && (
              <>
                {canImport && (
                  <Button onClick={() => void importChords()} disabled={importBusy}>
                    {importBusy ? 'Átvétel…' : 'Akkordok átvétele a PDF-ből'}
                  </Button>
                )}
                {importMsg && (
                  <p className={importMsg.kind === 'error' ? 'form-error' : 'form-info'} role="status">
                    {importMsg.text}
                  </p>
                )}
              </>
            )
          }
        />

        <div className="field">
          <label htmlFor={ids.chordpro} className="field__label">
            Akkordok (ChordPro)
          </label>
          <p id={ids.chordproHelp} className="field__help">
            Az akkordot szögletes zárójelben írd a szótag elé: [G]Áldjad, [D]lelkem. Szakaszcím: {'{comment: Refrén}'}
          </p>
          <textarea
            id={ids.chordpro}
            className="chordpro-input"
            rows={10}
            spellCheck={false}
            autoCapitalize="off"
            value={chordpro}
            onChange={(e) => setChordpro(e.target.value)}
            aria-describedby={ids.chordproHelp}
          />
          {chordpro.trim() && (
            <div className="chordpro-preview">
              <button
                type="button"
                role="switch"
                aria-checked={showPreview}
                className="switch"
                onClick={() => setShowPreview((v) => !v)}
              >
                <span className="switch__track" aria-hidden="true" />
                Előnézet
              </button>
              {showPreview && (
                <div className="chordpro-preview__sheet">
                  <ChordSheet source={chordpro} showChords transpose={0} baseKey={orNull(key)} />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor={ids.notes} className="field__label">
            Megjegyzés
          </label>
          <textarea id={ids.notes} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor={ids.link} className="field__label">
            Link
          </label>
          <input
            id={ids.link}
            type="url"
            inputMode="url"
            placeholder="https://youtube.com/…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </div>

        {saveError && (
          <p className="form-error" role="alert">
            {saveError}
          </p>
        )}
        <div className="form-actions">
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Mentés…' : 'Mentés'}
          </Button>
          <Link to={song ? `/enek/${song.id}` : '/'} className="btn btn--secondary">
            Mégse
          </Link>
        </div>
      </form>

      {song && (
        <div className="danger-zone">
          <Button
            variant="danger"
            onClick={() => {
              setDeleteError(null);
              setDeleteOpen(true);
            }}
          >
            Ének törlése
          </Button>
        </div>
      )}

      <ConfirmModal
        open={pendingImport !== null}
        title="Akkordok felülírása"
        message="A beírt akkordokat felülírja a PDF-ből átvett szöveg. Folytatod?"
        confirmLabel="Felülírás"
        onConfirm={() => pendingImport !== null && applyImport(pendingImport)}
        onCancel={() => setPendingImport(null)}
      />

      {song && (
        <ConfirmModal
          open={deleteOpen}
          title="Ének törlése"
          message={`Biztosan törlöd ezt az éneket: „${song.title}”? A próbalistákból is kikerül, és nem vonható vissza.`}
          confirmLabel="Törlés"
          busyLabel="Törlés…"
          danger
          busy={deleting}
          error={deleteError}
          onConfirm={() => void remove()}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}

interface FileFieldProps {
  label: string;
  storedPath: string | null;
  change: FileChange;
  onChange: (change: FileChange) => void;
  extra?: ReactNode;
}

function FileField({ label, storedPath, change, onChange, extra }: FileFieldProps) {
  const inputId = useId();
  const storedUrl = storedPath ? backend.fileUrl(storedPath) : '';

  let state: ReactNode;
  if (change instanceof File) {
    state = (
      <div className="file-state">
        <span className="file-state__name">{change.name}</span>
        <Button onClick={() => onChange(undefined)}>Mégse</Button>
      </div>
    );
  } else if (change === undefined && storedPath) {
    state = (
      <div className="file-state">
        <span className="file-state__name">Feltöltve</span>
        {storedUrl && (
          <a href={storedUrl} target="_blank" rel="noopener" className="btn btn--secondary">
            Megnyitás
          </a>
        )}
        <Button variant="danger" onClick={() => onChange(null)}>
          Eltávolítás
        </Button>
      </div>
    );
  }

  const showInput = !(change instanceof File) && !(change === undefined && storedPath);

  return (
    <div className="field">
      {showInput ? (
        <label htmlFor={inputId} className="field__label">
          {label}
        </label>
      ) : (
        <span className="field__label">{label}</span>
      )}
      {state}
      {change === null && storedPath && (
        <div className="file-state">
          <span className="file-state__name">A fájl mentéskor törlődik.</span>
          <Button onClick={() => onChange(undefined)}>Mégse</Button>
        </div>
      )}
      {showInput && (
        <input
          id={inputId}
          type="file"
          accept="application/pdf"
          className="file-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onChange(f);
            e.target.value = '';
          }}
        />
      )}
      {extra && <div className="file-extra">{extra}</div>}
    </div>
  );
}
