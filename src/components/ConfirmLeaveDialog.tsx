import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

interface ConfirmLeaveDialogProps {
  open: boolean;
  listName: string;
  leaving: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmLeaveDialog({
  open,
  listName,
  leaving,
  error,
  onCancel,
  onConfirm,
}: ConfirmLeaveDialogProps) {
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
      if (event.key === 'Escape' && !leaving) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, leaving, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/40 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !leaving) {
          onCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-list-title"
        aria-describedby="leave-list-description"
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl"
      >
        <h2
          id="leave-list-title"
          className="text-lg font-semibold tracking-tight text-[#14181F]"
        >
          Leave “{listName}”?
        </h2>
        <p
          id="leave-list-description"
          className="mt-2 text-sm leading-relaxed text-[#5A6472]"
        >
          You will lose access to this shared list and its items until the owner invites you
          again. The list itself will stay available for the owner and other members.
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
            disabled={leaving}
            className="min-h-[40px] rounded-lg border border-[#D4D9E1] bg-white px-4 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:opacity-50 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={leaving}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#9B1C1C] disabled:opacity-70 whitespace-nowrap"
          >
            {leaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {leaving ? 'Leaving...' : 'Leave list'}
          </button>
        </div>
      </div>
    </div>
  );
}
