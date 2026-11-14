import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { Announcements, DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useAuth } from '../../auth/useAuth';
import { useData } from '../../data/useData';
import { BackendError } from '../../lib/backend';
import type { Setlist, SetlistItem } from '../../lib/backend';
import { Button } from '../../components/Button';
import { ConfirmModal } from '../../components/Modal';
import { EmptyState } from '../../components/EmptyState';
import { useActiveSetlist } from './activeSetlist';
import { SetlistFormModal } from './SetlistFormModal';
import { SongPicker } from './SongPicker';
import {
  TRANSPOSE_MAX,
  TRANSPOSE_MIN,
  clampTranspose,
  formatSetlistDate,
  itemKeyLabel,
  moveItem,
  resolveItems,
} from './setlistUtils';
import type { ResolvedItem } from './setlistUtils';
import '../songs/songs.css';
import './setlists.css';

const SAVE_ERROR = 'Nem sikerült módosítani a próbalistát.';

export default function SetlistDetailPage() {
  const { id = '' } = useParams();
  const { setlists, loading, error, reload } = useData();
  const setlist = setlists.find((s) => s.id === id);

  let body;
  if (setlist) {
    body = <SetlistDetail setlist={setlist} />;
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
    body = <EmptyState title="A próbalista nem található" />;
  }

  return (
    <div className="setlist-detail-page">
      <Link to="/listak" className="back-link">
        ← Próbalisták
      </Link>
      {body}
    </div>
  );
}

function SetlistDetail({ setlist }: { setlist: Setlist }) {
  const { songs, saveSetlist, deleteSetlist, setSetlistItems } = useData();
  const { isEditor } = useAuth();
  const [activeId, setActiveId] = useActiveSetlist();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const resolved = useMemo(() => resolveItems(setlist, songs), [setlist, songs]);
  const isActive = activeId === setlist.id;
  const dateText = formatSetlistDate(setlist.date);

  async function saveItems(items: SetlistItem[]) {
    setActionError(null);
    try {
      await setSetlistItems(setlist.id, items);
    } catch (e) {
      setActionError(e instanceof BackendError ? e.message : SAVE_ERROR);
    }
  }

  const visibleItems = () => resolved.map((r) => ({ ...r.item }));

  function changeTranspose(index: number, value: number) {
    const items = visibleItems();
    items[index] = { ...items[index], transpose: clampTranspose(value) };
    void saveItems(items);
  }

  function remove(index: number) {
    void saveItems(visibleItems().filter((_, i) => i !== index));
  }

  function reorder(from: number, to: number) {
    void saveItems(moveItem(visibleItems(), from, to));
  }

  async function rename(name: string, date: string | null) {
    await saveSetlist({ id: setlist.id, name, date });
    setRenaming(false);
  }

  async function doDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteSetlist(setlist.id);
      if (isActive) setActiveId(null);
      navigate('/listak');
    } catch (e) {
      setDeleteError(e instanceof BackendError ? e.message : 'Nem sikerült a törlés.');
      setDeleting(false);
    }
  }

  const addButton = (
    <Button variant={resolved.length === 0 ? 'primary' : 'secondary'} onClick={() => setPicking(true)}>
      Énekek hozzáadása
    </Button>
  );

  return (
    <>
      <h1 className="page-title setlist-title">{setlist.name}</h1>
      {dateText && <p className="setlist-date">{dateText}</p>}

      <div className="detail-actions setlist-actions">
        {resolved.length > 0 && (
          <Link to={`/listak/${setlist.id}/vegig`} className="btn btn--primary">
            Végigjátszás
          </Link>
        )}
        {isEditor &&
          (isActive ? (
            <span className="btn btn--secondary btn--in-list setlist-active-indicator">Aktív lista</span>
          ) : (
            <Button variant="secondary" onClick={() => setActiveId(setlist.id)}>
              Legyen aktív
            </Button>
          ))}
      </div>

      {isEditor && (
        <div className="detail-actions setlist-edit-actions">
          <Button variant="secondary" onClick={() => setRenaming(true)}>
            Átnevezés
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDeleteError(null);
              setConfirmDelete(true);
            }}
          >
            Törlés
          </Button>
        </div>
      )}

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {resolved.length === 0 ? (
        <EmptyState title="A lista még üres" action={isEditor ? addButton : undefined} />
      ) : (
        <>
          {isEditor ? (
            <SortableItems
              items={resolved}
              onReorder={reorder}
              onTranspose={changeTranspose}
              onRemove={remove}
            />
          ) : (
            <ol className="setlist-items">
              {resolved.map((r, i) => (
                <li key={`${r.item.songId}-${i}`} className="setlist-item">
                  <ItemText entry={r} index={i} />
                </li>
              ))}
            </ol>
          )}
          {isEditor && <div className="setlist-add">{addButton}</div>}
        </>
      )}

      {renaming && (
        <SetlistFormModal
          title="Átnevezés"
          submitLabel="Mentés"
          initialName={setlist.name}
          initialDate={setlist.date}
          onSubmit={rename}
          onClose={() => setRenaming(false)}
        />
      )}
      {picking && <SongPicker setlist={setlist} onClose={() => setPicking(false)} />}
      <ConfirmModal
        open={confirmDelete}
        title="Próbalista törlése"
        message="A próbalista törlődik, az énekek megmaradnak."
        confirmLabel="Törlés"
        busyLabel="Törlés…"
        danger
        busy={deleting}
        error={deleteError}
        onConfirm={() => void doDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

function ItemText({ entry, index }: { entry: ResolvedItem; index: number }) {
  const { item, song } = entry;
  const key = itemKeyLabel(song.key, item.transpose);
  const tempo = song.tempo === 'gyors' ? 'Gyors' : 'Lassú';
  return (
    <div className="setlist-item__text">
      <span className="setlist-item__num" aria-hidden="true">
        {index + 1}.
      </span>
      <div className="setlist-item__body">
        <Link to={`/enek/${song.id}`} className="setlist-item__title">
          {song.title}
        </Link>
        <span className="setlist-item__meta">{key ? `${key} · ${tempo}` : tempo}</span>
      </div>
    </div>
  );
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Felemelve: ${String(active.data.current?.title ?? '')}.`,
  onDragOver: ({ active, over }) =>
    over ? `${String(active.data.current?.title ?? '')}: ${Number(over.data.current?.position ?? 0)}. hely.` : undefined,
  onDragEnd: ({ active, over }) =>
    over
      ? `Letéve: ${String(active.data.current?.title ?? '')}, ${Number(over.data.current?.position ?? 0)}. hely.`
      : 'Áthelyezés megszakítva.',
  onDragCancel: () => 'Áthelyezés megszakítva.',
};

const screenReaderInstructions = {
  draggable:
    'Az ének áthelyezéséhez nyomd meg a szóközt vagy az Entert, a nyilakkal mozgasd, majd szóközzel vagy Enterrel tedd le. Escape: mégse.',
};

interface SortableItemsProps {
  items: ResolvedItem[];
  onReorder: (from: number, to: number) => void;
  onTranspose: (index: number, value: number) => void;
  onRemove: (index: number) => void;
}

function SortableItems({ items, onReorder, onTranspose, onRemove }: SortableItemsProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map((r) => r.item.songId);

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onReorder(from, to);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="setlist-items">
          {items.map((r, i) => (
            <SortableRow
              key={r.item.songId}
              entry={r}
              index={i}
              onTranspose={(v) => onTranspose(i, v)}
              onRemove={() => onRemove(i)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

interface SortableRowProps {
  entry: ResolvedItem;
  index: number;
  onTranspose: (value: number) => void;
  onRemove: () => void;
}

function SortableRow({ entry, index, onTranspose, onRemove }: SortableRowProps) {
  const { item, song } = entry;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.songId,
    data: { title: song.title, position: index + 1 },
  });
  const style = { transform: CSS.Translate.toString(transform), transition };

  return (
    <li ref={setNodeRef} style={style} className={`setlist-item${isDragging ? ' setlist-item--dragging' : ''}`}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="setlist-item__handle"
        {...attributes}
        {...listeners}
        aria-label={`Áthelyezés: ${song.title}`}
      >
        <span aria-hidden="true">⠿</span>
      </button>
      <ItemText entry={entry} index={index} />
      <div className="setlist-item__controls">
        <div className="item-key" role="group" aria-label={`Hangnem: ${song.title}`}>
          <button
            type="button"
            className="item-key__btn"
            aria-label="Hangnem le"
            disabled={item.transpose <= TRANSPOSE_MIN}
            onClick={() => onTranspose(item.transpose - 1)}
          >
            {'−'}
          </button>
          <button
            type="button"
            className="item-key__btn"
            aria-label="Hangnem fel"
            disabled={item.transpose >= TRANSPOSE_MAX}
            onClick={() => onTranspose(item.transpose + 1)}
          >
            +
          </button>
        </div>
        <button type="button" className="setlist-item__remove" aria-label="Eltávolítás" onClick={onRemove}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </li>
  );
}
