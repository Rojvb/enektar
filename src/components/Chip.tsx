import type { ReactNode } from 'react';
import './components.css';

export interface ChipProps {
  children: ReactNode;
  /** Toggle state; rendered as aria-pressed when the chip is interactive. */
  selected?: boolean;
  /** When given the chip is a toggle button, otherwise a static label. */
  onClick?: () => void;
}

/** Pill-shaped tag/filter chip. */
export function Chip({ children, selected = false, onClick }: ChipProps) {
  const cls = `chip${selected ? ' chip--selected' : ''}`;
  if (!onClick) return <span className={cls}>{children}</span>;
  return (
    <button type="button" className={cls} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
