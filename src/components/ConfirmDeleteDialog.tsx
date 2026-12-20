import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

interface ConfirmDeleteDialogProps {
  open: boolean;
  listName: string;
  itemCount: number;
  deleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteDialog({
  open,
  listName,
  itemCount,
  deleting,
  error,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => cancelBtnRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, deleting, onCancel]);

  if (!open) return null;

  const itemSummary =
    itemCount === 0
      ? 'This list has no items.'
      : itemCount === 1
        ? 'Its 1 item will also be permanently deleted.'
        : `All ${itemCount} items inside it will also be permanently deleted.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/40 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) {
          onCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-list-title"
        aria-describedby="delete-list-description"
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl"
      >
        <h2
          id="delete-list-title"
          className="text-lg font-semibold tracking-tight text-[#14181F]"
        >
          Delete “{listName}”?
        </h2>
        <p
          id="delete-list-description"
          className="mt-2 text-sm leading-relaxed text-[#5A6472]"
        >
          {itemSummary} This action cannot be undone.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-3.5 py-2.5 text-sm text-[#9B1C1C]"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-[40px] rounded-lg border border-[#D4D9E1] bg-white px-4 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:opacity-50 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={deleting}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#9B1C1C] disabled:opacity-70 whitespace-nowrap"
          >
            {deleting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {deleting ? 'Deleting...' : 'Delete list'}
          </button>
        </div>
      </div>
    </div>
  );
}
