import type { ReactNode } from 'react';
import './components.css';

export interface EmptyStateProps {
  title: string;
  /** Optional explanation under the title. */
  description?: ReactNode;
  /** Optional action (button or link). */
  action?: ReactNode;
}

/** Centered message for empty lists, missing items and load errors. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <p className="empty-state__title">{title}</p>
      {description && <p className="empty-state__text">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
