import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Native <dialog> modal: focus trapping, Esc to close and focus return come from the
 * browser. Clicking the dimmed backdrop also closes it.
 */
export default function Modal({
  open,
  onClose,
  labelledBy,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Start on the element marked data-autofocus (e.g. Close) rather than the first
      // control, so opening the modal doesn't land focus inside a filter dropdown.
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={labelledBy}
      onClose={onClose}
      // Only a press that starts AND ends on the backdrop closes, so drag-selecting
      // text inside the modal and releasing outside doesn't dismiss it.
      onPointerDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}
