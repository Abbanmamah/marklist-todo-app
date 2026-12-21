import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Loader2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { Priority, TodoItem } from '../types';
import { LIMITS, validateItemText } from '../utils/todoRules';
import { PriorityBadge, PrioritySelect } from './PriorityBadge';

interface ItemRowProps {
  item: TodoItem;
  readOnly?: boolean;
  draggable?: boolean;
  index?: number;
  groupSize?: number;
  onToggleDone: (item: TodoItem) => Promise<void>;
  onUpdateDetails: (
    item: TodoItem,
    nextText: string,
    nextPriority: Priority
  ) => Promise<void>;
  onChangePriority?: (item: TodoItem, nextPriority: Priority) => Promise<void>;
  onMove?: (item: TodoItem, direction: 'up' | 'down') => Promise<void>;
  onDelete: (item: TodoItem) => Promise<void>;
}

export function ItemRow({
  item,
  readOnly = false,
  draggable = false,
  index = 0,
  groupSize = 1,
  onToggleDone,
  onUpdateDetails,
  onChangePriority,
  onMove,
  onDelete,
}: ItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(item.text);
  const [draftPriority, setDraftPriority] = useState<Priority>(item.priority);
  const [editError, setEditError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<
    'toggle' | 'save' | 'priority' | 'move' | 'delete' | null
  >(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: readOnly || !draggable || editing,
    data: {
      type: 'item',
      priority: item.priority,
    },
  });

  const style = draggable
    ? {
        transform: CSS.Transform.toString(transform),
        transition,
      }
    : undefined;

  useEffect(() => {
    if (editing) {
      setDraftText(item.text);
      setDraftPriority(item.priority);
      setEditError(null);
      const frame = requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [editing, item.text, item.priority]);

  const handleToggle = async () => {
    if (readOnly || busyAction) return;
    setBusyAction('toggle');
    try {
      await onToggleDone(item);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (readOnly || busyAction) return;
    setBusyAction('delete');
    try {
      await onDelete(item);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePriorityChange = async (nextPriority: Priority) => {
    if (readOnly || !onChangePriority || busyAction || nextPriority === item.priority) return;
    setBusyAction('priority');
    try {
      await onChangePriority(item, nextPriority);
    } finally {
      setBusyAction(null);
    }
  };

  const handleMove = async (direction: 'up' | 'down') => {
    if (readOnly || !onMove || busyAction) return;
    setBusyAction('move');
    try {
      await onMove(item, direction);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSave = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (busyAction) return;

    const check = validateItemText(draftText);
    if (!check.valid) {
      setEditError(check.error);
      inputRef.current?.focus();
      return;
    }

    if (
      check.value === item.text &&
      draftPriority === item.priority &&
      item.hasExplicitPriority &&
      item.hasExplicitSortOrder
    ) {
      setEditing(false);
      setEditError(null);
      return;
    }

    setBusyAction('save');
    setEditError(null);
    try {
      await onUpdateDetails(item, check.value, draftPriority);
      setEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update item.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelEdit = () => {
    setEditing(false);
    setDraftText(item.text);
    setDraftPriority(item.priority);
    setEditError(null);
  };

  const canMoveUp = draggable && index > 0;
  const canMoveDown = draggable && index < groupSize - 1;

  return (
    <li
      ref={setNodeRef}
      style={style}
      data-item-id={item.id}
      data-priority={item.priority}
      className={`group border-b border-[#EEF0F3] bg-white transition-colors last:border-b-0 ${
        isDragging ? 'z-20 opacity-40 ring-1 ring-[#2255D6]/30' : 'hover:bg-[#FAFBFD]'
      }`}
    >
      <div className="flex flex-col gap-2 px-2 py-2.5 sm:flex-row sm:items-center sm:gap-2 sm:px-3">
        {/* Top / left group: drag handle + checkbox + text/editor */}
        <div className="flex min-w-0 flex-1 items-start gap-1.5 sm:items-center">
          {!readOnly && draggable && !editing && (
            <button
              ref={setActivatorNodeRef}
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Drag to reorder "${item.text}"`}
              className="mt-0.5 flex h-9 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-[#8A93A1] transition-colors hover:bg-[#ECEFF3] hover:text-[#14181F] active:cursor-grabbing sm:mt-0"
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {readOnly ? (
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center sm:mt-0"
              aria-label={item.done ? 'Completed' : 'Open'}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                  item.done
                    ? 'border-[#8A93A1] bg-[#8A93A1] text-white'
                    : 'border-[#CBD2DC] bg-[#FAFBFD]'
                }`}
                aria-hidden="true"
              >
                {item.done && <Check className="h-3.5 w-3.5" strokeWidth={2.75} />}
              </span>
            </span>
          ) : (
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
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#EEF2FC] disabled:opacity-50 sm:mt-0"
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
          )}

          <div className="min-w-0 flex-1">
            {editing ? (
              <form onSubmit={handleSave} noValidate className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label htmlFor={`edit-item-${item.id}`} className="sr-only">
                    Edit item text
                  </label>
                  <input
                    ref={inputRef}
                    id={`edit-item-${item.id}`}
                    type="text"
                    value={draftText}
                    maxLength={LIMITS.ITEM_TEXT_MAX}
                    disabled={busyAction === 'save'}
                    onChange={(e) => {
                      setDraftText(e.target.value);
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
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <PrioritySelect
                      id={`edit-priority-${item.id}`}
                      value={draftPriority}
                      ariaLabel={`Edit priority for "${item.text}"`}
                      disabled={busyAction === 'save'}
                      compact
                      onChange={setDraftPriority}
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'save'}
                      className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-[#2255D6] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap"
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
                      className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#D4D9E1] bg-white text-[#5A6472] transition-colors hover:bg-[#F6F7F9] hover:text-[#14181F]"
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
                className={`block break-words py-1.5 text-[15px] leading-snug transition-colors sm:py-0 ${
                  item.done ? 'text-[#8A93A1] line-through' : 'text-[#14181F]'
                }`}
              >
                {item.text}
              </span>
            )}
          </div>
        </div>

        {/* Right / secondary controls: priority badge/selector + keyboard move + edit + delete */}
        {!editing && (
          <div
            className={`flex shrink-0 flex-wrap items-center gap-1 sm:flex-nowrap ${
              !readOnly && draggable ? 'pl-[72px] sm:pl-0' : 'pl-[42px] sm:pl-0'
            }`}
          >
            {readOnly || item.done ? (
              <PriorityBadge priority={item.priority} muted={item.done} />
            ) : (
              <PrioritySelect
                value={item.priority}
                ariaLabel={`Priority for "${item.text}"`}
                disabled={busyAction !== null}
                compact
                onChange={(next) => void handlePriorityChange(next)}
              />
            )}

            {!readOnly && draggable && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => void handleMove('up')}
                  disabled={!canMoveUp || busyAction !== null}
                  aria-label={`Move "${item.text}" up`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#ECEFF3] hover:text-[#14181F] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleMove('down')}
                  disabled={!canMoveDown || busyAction !== null}
                  aria-label={`Move "${item.text}" down`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#ECEFF3] hover:text-[#14181F] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  disabled={busyAction !== null}
                  aria-label={`Edit "${item.text}"`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#EEF2FC] hover:text-[#2255D6] disabled:opacity-40"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={busyAction !== null}
                  aria-label={`Delete "${item.text}"`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#FDF3F3] hover:text-[#C81E1E] disabled:opacity-40"
                >
                  {busyAction === 'delete' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C81E1E]" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * Lightweight preview rendered inside DragOverlay while dragging an item.
 */
export function ItemDragPreview({ item }: { item: TodoItem }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-[#2255D6]/40 bg-white px-3 py-2.5 shadow-lg">
      <GripVertical className="h-4 w-4 shrink-0 text-[#2255D6]" aria-hidden="true" />
      <span className="truncate text-[15px] font-medium text-[#14181F]">{item.text}</span>
      <PriorityBadge priority={item.priority} />
    </div>
  );
}
