import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { useData } from '../../data/useData';
import { BackendError } from '../../lib/backend';
import type { Setlist } from '../../lib/backend';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { SongView } from '../songs/SongView';
import { resolveItems } from './setlistUtils';
import type { ResolvedItem } from './setlistUtils';
import '../songs/songs.css';
import './setlists.css';

export default function PlayThroughPage() {
  const { id = '' } = useParams();
  const { setlists, loading, error, reload } = useData();
  const setlist = setlists.find((s) => s.id === id);

  if (setlist) return <PlayThrough setlist={setlist} />;

  let body;
  if (loading) {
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
    body = <EmptyState title="A próbalista nem található" />;
  }
  return (
    <div className="play-page">
      <Link to="/listak" className="back-link">
        ← Próbalisták
      </Link>
      {body}
    </div>
  );
}

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

function PlayThrough({ setlist }: { setlist: Setlist }) {
  const { songs } = useData();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const resolved = useMemo(() => resolveItems(setlist, songs), [setlist, songs]);
  const total = resolved.length;
  const raw = Number.parseInt(params.get('i') ?? '0', 10);
  const index = total === 0 ? 0 : Math.min(total - 1, Math.max(0, Number.isFinite(raw) ? raw : 0));
  const listPath = `/listak/${setlist.id}`;
  const current = resolved[index];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [index]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (isTypingTarget(e.target)) return;
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        setParams({ i: String(index - 1) }, { replace: true });
      } else if (e.key === 'ArrowRight' && index < total - 1) {
        e.preventDefault();
        setParams({ i: String(index + 1) }, { replace: true });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, total, setParams]);

  if (!current) {
    return (
      <div className="play-page">
        <Link to={listPath} className="back-link">
          ← Lista
        </Link>
        <EmptyState title="A lista üres" />
      </div>
    );
  }

  const go = (i: number) => setParams({ i: String(i) }, { replace: true });
  const isLast = index === total - 1;

  return (
    <div className="play-page">
      <div className="play-top">
        <Link to={listPath} className="back-link">
          ← Lista
        </Link>
        <div className="play-top__info">
          <span className="play-top__pos">
            {index + 1} / {total}
          </span>
          <span className="play-top__name">{setlist.name}</span>
        </div>
      </div>

      {/* Keyed by position so the local transpose resets to the item's value on navigation. */}
      <PlaySong key={`${index}-${current.item.songId}`} setlist={setlist} entry={current} index={index} />

      <nav className="play-nav" aria-label="Lapozás">
        <div className="container play-nav__inner">
          {index > 0 ? (
            <Button variant="secondary" onClick={() => go(index - 1)}>
              Előző
            </Button>
          ) : (
            <span />
          )}
          {isLast ? (
            <Button variant="primary" onClick={() => navigate(listPath)}>
              Vége
            </Button>
          ) : (
            <Button variant="primary" onClick={() => go(index + 1)}>
              Következő
            </Button>
          )}
        </div>
      </nav>
    </div>
  );
}

interface PlaySongProps {
  setlist: Setlist;
  entry: ResolvedItem;
  index: number;
}

function PlaySong({ setlist, entry, index }: PlaySongProps) {
  const { isEditor } = useAuth();
  const { songs, setSetlistItems } = useData();
  const [transpose, setTranspose] = useState(entry.item.transpose);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const changed = transpose !== entry.item.transpose;

  async function saveToList() {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const items = resolveItems(setlist, songs).map((r) => ({ ...r.item }));
      items[index] = { ...items[index], transpose };
      await setSetlistItems(setlist.id, items);
    } catch (e) {
      setSaveError(e instanceof BackendError ? e.message : 'Nem sikerült a mentés.');
    } finally {
      setSaving(false);
    }
  }

  const extra =
    isEditor && (changed || saveError) ? (
      <div className="detail-actions">
        {changed && (
          <Button variant="secondary" className="btn--small" disabled={saving} onClick={() => void saveToList()}>
            Mentés a listába
          </Button>
        )}
        {saveError && (
          <p className="form-error" role="alert">
            {saveError}
          </p>
        )}
      </div>
    ) : undefined;

  return <SongView song={entry.song} transpose={transpose} onTransposeChange={setTranspose} headerExtra={extra} />;
}
