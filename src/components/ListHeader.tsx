import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, LogOut, Pencil, Share2, Trash2, X } from 'lucide-react';
import type { TodoList } from '../types';
import { formatOpenLabel, LIMITS, validateListName } from '../utils/todoRules';
import { RoleBadge } from './RoleBadge';

interface ListHeaderProps {
  list: TodoList;
  openCount: number;
  doneCount: number;
  memberCount: number;
  onRename: (nextName: string) => Promise<void>;
  onRequestShare: () => void;
  onRequestDelete: () => void;
  onRequestLeave: () => void;
}

export function ListHeader({
  list,
  openCount,
  doneCount,
  memberCount,
  onRename,
  onRequestShare,
  onRequestDelete,
  onRequestLeave,
}: ListHeaderProps) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(list.name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isOwner = list.myRole === 'owner';

  useEffect(() => {
    setRenaming(false);
    setDraft(list.name);
    setError(null);
  }, [list.id, list.name]);

  useEffect(() => {
    if (renaming) {
      const frame = requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [renaming]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !isOwner) return;

    const check = validateListName(draft);
    if (!check.valid) {
      setError(check.error);
      inputRef.current?.focus();
      return;
    }

    if (check.value === list.name) {
      setRenaming(false);
      setError(null);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onRename(check.value);
      setRenaming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename the list.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <header className="border-b border-[#E4E7EC] pb-6">
      {renaming && isOwner ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label htmlFor="rename-list-input" className="sr-only">
              Rename list
            </label>
            <input
              ref={inputRef}
              id="rename-list-input"
              type="text"
              value={draft}
              maxLength={LIMITS.LIST_NAME_MAX}
              disabled={saving}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setRenaming(false);
                  setDraft(list.name);
                  setError(null);
                }
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'rename-list-error' : undefined}
              className={`min-w-0 flex-1 rounded-lg border bg-white px-3.5 py-2 font-display text-xl font-semibold text-[#14181F] sm:text-2xl ${
                error ? 'border-[#C81E1E]' : 'border-[#2255D6]'
              }`}
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap"
              >
                {saving && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenaming(false);
                  setDraft(list.name);
                  setError(null);
                }}
                disabled={saving}
                aria-label="Cancel renaming list"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4D9E1] bg-white text-[#5A6472] transition-colors hover:bg-[#F6F7F9] hover:text-[#14181F]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          {error && (
            <p id="rename-list-error" role="alert" className="text-sm text-[#B42318]">
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="break-words text-2xl font-semibold tracking-tight text-[#14181F] sm:text-[28px]">
                {list.name}
              </h1>
              {!isOwner && <RoleBadge role={list.myRole} />}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#5A6472] tabular-nums">
              <span>{formatOpenLabel(openCount)}</span>
              {doneCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{doneCount} done</span>
                </>
              )}
              {isOwner && memberCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Shared with {memberCount} {memberCount === 1 ? 'person' : 'people'}
                  </span>
                </>
              )}
              {!isOwner && list.ownerEmail && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Shared by {list.ownerEmail}</span>
                </>
              )}
              {list.myRole === 'viewer' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>View only</span>
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isOwner ? (
              <>
                <button
                  type="button"
                  onClick={onRequestShare}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3.5 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] whitespace-nowrap shrink-0"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {memberCount > 0 ? `Share (${memberCount})` : 'Share'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(list.name);
                    setError(null);
                    setRenaming(true);
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3.5 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] whitespace-nowrap shrink-0"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Rename
                </button>
                <button
                  type="button"
                  onClick={onRequestDelete}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3.5 py-2 text-sm font-medium text-[#B42318] transition-colors hover:border-[#F3C6C6] hover:bg-[#FDF3F3] whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onRequestLeave}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3.5 py-2 text-sm font-medium text-[#B42318] transition-colors hover:border-[#F3C6C6] hover:bg-[#FDF3F3] whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Leave list
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
