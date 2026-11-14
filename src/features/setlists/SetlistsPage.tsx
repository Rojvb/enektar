import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { useData } from '../../data/useData';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { useActiveSetlist } from './activeSetlist';
import { SetlistFormModal } from './SetlistFormModal';
import { resolveItems, setlistSummary, sortSetlists } from './setlistUtils';
import '../songs/songs.css';
import './setlists.css';

export default function SetlistsPage() {
  const { setlists, songs, loading, error, reload, saveSetlist } = useData();
  const { isEditor } = useAuth();
  const [activeId, setActiveId] = useActiveSetlist();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const sorted = useMemo(() => sortSetlists(setlists), [setlists]);

  if (loading && setlists.length === 0) {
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

  async function create(name: string, date: string | null) {
    const saved = await saveSetlist({ name, date });
    setActiveId(saved.id);
    setCreating(false);
    navigate(`/listak/${saved.id}`);
  }

  const newButton = (
    <Button variant="primary" onClick={() => setCreating(true)}>
      Új próbalista
    </Button>
  );

  return (
    <div className="setlists-page">
      <div className="page-head">
        <h1 className="page-title">Próbalisták</h1>
        {isEditor && sorted.length > 0 && newButton}
      </div>

      {sorted.length === 0 ? (
        <EmptyState title="Még nincs próbalista" action={isEditor ? newButton : undefined} />
      ) : (
        <ul className="setlist-rows">
          {sorted.map((s) => (
            <li key={s.id} className="setlist-row">
              <Link to={`/listak/${s.id}`} className="setlist-row__link">
                <span className="setlist-row__name">
                  {s.name}
                  {s.id === activeId && <span className="active-badge">Aktív</span>}
                </span>
                <span className="setlist-row__meta">{setlistSummary(s.date, resolveItems(s, songs).length)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <SetlistFormModal
          title="Új próbalista"
          submitLabel="Létrehozás"
          onSubmit={create}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
