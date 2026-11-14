import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import './components.css';

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Action buttons, shown right-aligned under the content. */
  footer?: ReactNode;
  /** Extra class on the <dialog> (e.g. a full-height sheet variant). */
  className?: string;
}

/** Native <dialog> modal. Esc and the "Bezárás" button call `onClose`; content mounts only while open. */
export function Modal({ open, title, onClose, children, footer, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
      // showModal() focuses the first focusable (the close button); prefer the first field.
      d.querySelector<HTMLElement>('input:not([type=hidden]):not([disabled]), textarea, select')?.focus();
    } else if (!open && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={className ? `modal ${className}` : 'modal'}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        // The browser may close the dialog itself (e.g. repeated Esc); keep state in sync.
        if (open) onClose();
      }}
      onKeyDown={(e) => {
        // Fallback for environments without native cancel handling.
        if (e.key === 'Escape' && typeof ref.current?.showModal !== 'function') {
          e.preventDefault();
          onClose();
        }
      }}
    >
      {open && (
        <div className="modal__box">
          <div className="modal__head">
            <h2 id={titleId} className="modal__title">
              {title}
            </h2>
            <button type="button" className="modal__close" onClick={onClose}>
              Bezárás
            </button>
          </div>
          <div className="modal__body">{children}</div>
          {footer && <div className="modal__footer">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  /** Shown on the confirm button while `busy`. */
  busyLabel?: string;
  danger?: boolean;
  busy?: boolean;
  /** Hungarian error shown above the buttons. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Yes/no confirmation built on Modal ("Mégse" + confirm button). */
export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  busyLabel,
  danger = false,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Mégse
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
            {busy && busyLabel ? busyLabel : confirmLabel}
          </Button>
        </>
      }
    >
      <p className="modal__text">{message}</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
