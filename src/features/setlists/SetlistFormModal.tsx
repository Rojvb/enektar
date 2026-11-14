import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { BackendError } from '../../lib/backend';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';

export interface SetlistFormModalProps {
  title: string;
  submitLabel: string;
  initialName?: string;
  initialDate?: string | null;
  onSubmit: (name: string, date: string | null) => Promise<void>;
  onClose: () => void;
}

/** Name + date dialog for creating or renaming a setlist. Render it only while open (state resets on mount). */
export function SetlistFormModal({
  title,
  submitLabel,
  initialName = '',
  initialDate = null,
  onSubmit,
  onClose,
}: SetlistFormModalProps) {
  const [name, setName] = useState(initialName);
  const [date, setDate] = useState(initialDate ?? '');
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = useId();
  const nameId = useId();
  const dateId = useId();
  const nameErrorId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(name.trim(), date || null);
    } catch (err) {
      setError(err instanceof BackendError ? err.message : 'Nem sikerült a mentés.');
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Mégse
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={busy}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} className="setlist-form" onSubmit={(e) => void submit(e)} noValidate>
        <div className="field">
          <label htmlFor={nameId} className="field__label">
            Név*
          </label>
          <input
            id={nameId}
            type="text"
            value={name}
            placeholder="Vasárnapi alkalom"
            aria-invalid={nameError || undefined}
            aria-describedby={nameError ? nameErrorId : undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (e.target.value.trim()) setNameError(false);
            }}
          />
          {nameError && (
            <p id={nameErrorId} className="form-error">
              Add meg a lista nevét.
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={dateId} className="field__label">
            Dátum
          </label>
          <input id={dateId} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
