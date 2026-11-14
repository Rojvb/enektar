import type { Tempo } from '../lib/backend';
import './components.css';

/** Small tempo badge: Gyors (warm) / Lassú (cool). */
export function TempoBadge({ tempo }: { tempo: Tempo }) {
  return (
    <span className={`tempo-badge tempo-badge--${tempo}`}>{tempo === 'gyors' ? 'Gyors' : 'Lassú'}</span>
  );
}
