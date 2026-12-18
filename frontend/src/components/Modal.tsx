import { useEffect, useRef, type ReactNode } from 'react';

type Props = {
  open: boolean;
  /** Escape, or a click on the backdrop. */
  onCancel: () => void;
  className: string;
  labelledBy: string;
  children: ReactNode;
};

/**
 * A native modal <dialog>: the browser keeps focus inside it and puts it
 * above the page. Escape asks the owner instead of closing straight away.
 */
export function Modal({ open, onCancel, className, labelledBy, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  // A click on the backdrop lands on the <dialog> itself: it cancels, like Escape.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const cancelOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) onCancel();
    };
    dialog.addEventListener('mousedown', cancelOnBackdrop);
    return () => dialog.removeEventListener('mousedown', cancelOnBackdrop);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      {children}
    </dialog>
  );
}
