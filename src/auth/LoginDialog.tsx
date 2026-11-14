import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/Button';
import { BackendError, isDemo } from '../lib/backend';
import { useAuth } from './useAuth';

export interface LoginDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Shared-password login ("Szerkesztés"). Closes itself on success. */
export function LoginDialog({ open, onClose }: LoginDialogProps) {
  return (
    <Modal open={open} title="Belépés a szerkesztéshez" onClose={onClose}>
      {/* Mounted only while open, so the form state resets each time. */}
      <LoginForm onDone={onClose} />
    </Modal>
  );
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const { login } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputId = useId();
  const errorId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await login(password);
      onDone();
    } catch (err) {
      setError(err instanceof BackendError ? err.message : 'Váratlan hiba történt. Próbáld újra.');
      setBusy(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit}>
      <label htmlFor={inputId}>Jelszó</label>
      <input
        id={inputId}
        type="password"
        autoComplete="current-password"
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="form-error" role="alert">
          {error}
        </p>
      )}
      {isDemo && <p className="login-hint">Bemutató módban a jelszó: demo</p>}
      <div className="modal__footer">
        <Button type="submit" variant="primary" disabled={busy || password === ''}>
          {busy ? 'Belépés…' : 'Belépés'}
        </Button>
      </div>
    </form>
  );
}
