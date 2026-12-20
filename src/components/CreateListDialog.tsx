import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { LIMITS, validateListName } from '../utils/todoRules';

interface CreateListDialogProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
}

export function CreateListDialog({ open, onClose, onCreate }: CreateListDialogProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setError(null);
      setSubmitting(false);
      // Focus after paint so keyboard users can type right away
      const frame = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const check = validateListName(name);
    if (!check.valid) {
      setError(check.error);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onCreate(check.value);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the list.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/40 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-list-title"
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-list-title"
              className="text-lg font-semibold tracking-tight text-[#14181F]"
            >
              Create a new list
            </h2>
            <p className="mt-1 text-sm text-[#5A6472]">
              Give your list a clear name so tasks stay easy to find.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close create list dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#F1F3F5] hover:text-[#14181F] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <label
            htmlFor="new-list-name"
            className="block text-sm font-medium text-[#14181F]"
          >
            List name
          </label>
          <input
            ref={inputRef}
            id="new-list-name"
            type="text"
            value={name}
            maxLength={LIMITS.LIST_NAME_MAX}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="For example: Groceries or Errands"
            disabled={submitting}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'new-list-error' : undefined}
            className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-[15px] text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
              error
                ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                : 'border-[#D4D9E1] hover:border-[#B5BECB]'
            }`}
          />
          {error && (
            <p id="new-list-error" role="alert" className="mt-1.5 text-sm text-[#B42318]">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[40px] rounded-lg border border-[#D4D9E1] bg-white px-4 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:opacity-50 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap"
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {submitting ? 'Creating...' : 'Create list'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
