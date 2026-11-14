import { normalizeKey, transposeKey } from '../lib/chordpro';
import './KeyControl.css';

export interface KeyControlProps {
  /** Stored song key (international or Hungarian spelling), or null if unknown. */
  baseKey: string | null;
  /** Semitone offset, −11..11. */
  value: number;
  onChange: (value: number) => void;
}

const TRANSPOSE_MIN = -11;
const TRANSPOSE_MAX = 11;

function clamp(n: number): number {
  return Math.min(TRANSPOSE_MAX, Math.max(TRANSPOSE_MIN, n));
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** "C" at 0, "C → D (+2)" when shifted; just "+2" when the base key is unknown. */
function keyLabel(baseKey: string | null, value: number): string {
  const base = normalizeKey(baseKey);
  if (!base) return value === 0 ? '0' : signed(value);
  if (value === 0) return base;
  return `${base} → ${transposeKey(base, value)} (${signed(value)})`;
}

export function KeyControl({ baseKey, value, onChange }: KeyControlProps) {
  return (
    <div className="key-control" role="group" aria-label="Hangnem">
      <button
        type="button"
        className="key-control__btn"
        aria-label="Hangnem le"
        disabled={value <= TRANSPOSE_MIN}
        onClick={() => onChange(clamp(value - 1))}
      >
        {'−'}
      </button>
      <span className="key-control__label" aria-live="polite">
        {keyLabel(baseKey, value)}
      </span>
      <button
        type="button"
        className="key-control__btn"
        aria-label="Hangnem fel"
        disabled={value >= TRANSPOSE_MAX}
        onClick={() => onChange(clamp(value + 1))}
      >
        +
      </button>
      {value !== 0 && (
        <button type="button" className="key-control__reset" onClick={() => onChange(0)}>
          Eredeti
        </button>
      )}
    </div>
  );
}
