import { useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { LoginDialog } from '../auth/LoginDialog';
import { useViewMode } from '../lib/viewMode';
import type { ViewMode } from '../lib/viewMode';
import { Button } from './Button';
import './components.css';

const MODES: { value: ViewMode; label: string }[] = [
  { value: 'enekes', label: 'Énekes' },
  { value: 'gitaros', label: 'Gitáros' },
];

/** Header right side: view-mode toggle and login/logout. */
export function HeaderActions() {
  const [mode, setMode] = useViewMode();
  const { isEditor, logout } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);

  return (
    <div className="header-actions">
      <div className="segmented" role="group" aria-label="Nézet">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            className="segmented__item"
            aria-pressed={mode === m.value}
            onClick={() => setMode(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {isEditor ? (
        <Button variant="secondary" onClick={() => void logout().catch(() => undefined)}>
          Kilépés
        </Button>
      ) : (
        <Button variant="secondary" onClick={() => setLoginOpen(true)}>
          Szerkesztés
        </Button>
      )}
      <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}
