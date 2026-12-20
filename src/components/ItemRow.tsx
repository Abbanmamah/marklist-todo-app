import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Loader2, Pencil, Trash2, X } from 'lucide-react';
import type { TodoItem } from '../types';
import { LIMITS, validateItemText } from '../utils/todoRules';

interface ItemRowProps {
  item: TodoItem;
  onToggleDone: (item: TodoItem) => Promise<void>;
  onUpdateText: (item: TodoItem, nextText: string) => Promise<void>;
  onDelete: (item: TodoItem) => Promise<void>;
}

export function ItemRow({
  item,
  onToggleDone,
  onUpdateText,
  onDelete,
}: ItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);
  const [editError, setEditError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'toggle' | 'save' | 'delete' | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(item.text);
      setEditError(null);
      const frame = requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [editing, item.text]);

  const handleToggle = async () => {
    if (busyAction) return;
    setBusyAction('toggle');
    try {
      await onToggleDone(item);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (busyAction) return;
    setBusyAction('delete');
    try {
      await onDelete(item);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSave = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (busyAction) return;

    const check = validateItemText(draft);
    if (!check.valid) {
      setEditError(check.error);
      inputRef.current?.focus();
      return;
    }

    if (check.value === item.text) {
      setEditing(false);
      setEditError(null);
      return;
    }

    setBusyAction('save');
    setEditError(null);
    try {
      await onUpdateText(item, check.value);
      setEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update item.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelEdit = () => {
    setEditing(false);
    setDraft(item.text);
    setEditError(null);
  };

  return (
    <li className="group border-b border-[#EEF0F3] transition-colors last:border-b-0 hover:bg-[#FAFBFD]">
      <div className="flex min-h-[52px] items-start gap-3 px-2 py-2.5 sm:items-center sm:px-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={item.done}
          aria-label={
            item.done
              ? `Mark "${item.text}" as not done`
              : `Mark "${item.text}" as done`
          }
          disabled={busyAction !== null}
          onClick={() => void handleToggle()}
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#EEF2FC] disabled:opacity-50 sm:mt-0 sm:h-9 sm:w-9"
        >
          {busyAction === 'toggle' ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#2255D6]" aria-hidden="true" />
          ) : (
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                item.done
                  ? 'border-[#2255D6] bg-[#2255D6] text-white'
                  : 'border-[#BFC7D4] bg-white group-hover:border-[#2255D6]'
              }`}
              aria-hidden="true"
            >
              {item.done && <Check className="h-3.5 w-3.5" strokeWidth={2.75} />}
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1">
          {editing ? (
            <form onSubmit={handleSave} noValidate className="space-y-1.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor={`edit-item-${item.id}`} className="sr-only">
                  Edit item text
                </label>
                <input
                  ref={inputRef}
                  id={`edit-item-${item.id}`}
                  type="text"
                  value={draft}
                  maxLength={LIMITS.ITEM_TEXT_MAX}
                  disabled={busyAction === 'save'}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (editError) setEditError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      handleCancelEdit();
                    }
                  }}
                  aria-invalid={Boolean(editError)}
                  aria-describedby={editError ? `edit-error-${item.id}` : undefined}
                  className={`min-w-0 flex-1 rounded-lg border bg-white px-3 py-1.5 text-[15px] text-[#14181F] ${
                    editError ? 'border-[#C81E1E]' : 'border-[#2255D6]'
                  }`}
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="submit"
                    disabled={busyAction === 'save'}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-[#2255D6] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap"
                  >
                    {busyAction === 'save' && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={busyAction === 'save'}
                    aria-label="Cancel editing"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D9E1] bg-white text-[#5A6472] transition-colors hover:bg-[#F6F7F9] hover:text-[#14181F]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {editError && (
                <p id={`edit-error-${item.id}`} role="alert" className="text-xs text-[#B42318]">
                  {editError}
                </p>
              )}
            </form>
          ) : (
            <span
              className={`block break-words py-2 text-[15px] leading-snug transition-colors sm:py-0 ${
                item.done ? 'text-[#8A93A1] line-through' : 'text-[#14181F]'
              }`}
            >
              {item.text}
            </span>
          )}
        </div>

        {!editing && (
          <div className="flex shrink-0 items-center gap-0.5 sm:opacity-70 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              disabled={busyAction !== null}
              aria-label={`Edit "${item.text}"`}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#EEF2FC] hover:text-[#2255D6] disabled:opacity-40 sm:h-9 sm:w-9"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={busyAction !== null}
              aria-label={`Delete "${item.text}"`}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#FDF3F3] hover:text-[#C81E1E] disabled:opacity-40 sm:h-9 sm:w-9"
            >
              {busyAction === 'delete' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#C81E1E]" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
