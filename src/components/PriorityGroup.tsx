import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { Priority, TodoItem } from '../types';
import { PRIORITY_LABELS } from '../utils/todoRules';
import { ItemRow } from './ItemRow';
import { PRIORITY_HEADING_STYLES } from './PriorityBadge';

interface PriorityGroupProps {
  priority: Priority;
  items: TodoItem[];
  isAnyDragging: boolean;
  readOnly?: boolean;
  onToggleDone: (item: TodoItem) => Promise<void>;
  onUpdateDetails: (
    item: TodoItem,
    nextText: string,
    nextPriority: Priority
  ) => Promise<void>;
  onChangePriority: (item: TodoItem, nextPriority: Priority) => Promise<void>;
  onMove: (item: TodoItem, direction: 'up' | 'down') => Promise<void>;
  onDelete: (item: TodoItem) => Promise<void>;
}

export function PriorityGroup({
  priority,
  items,
  isAnyDragging,
  readOnly = false,
  onToggleDone,
  onUpdateDetails,
  onChangePriority,
  onMove,
  onDelete,
}: PriorityGroupProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `group:${priority}`,
    disabled: readOnly,
    data: {
      type: 'group',
      priority,
    },
  });

  // Hide empty groups when idle; show them as drop targets while dragging.
  if (items.length === 0 && (!isAnyDragging || readOnly)) {
    return null;
  }

  const label = PRIORITY_LABELS[priority];

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label} priority items`}
      data-priority-group={priority}
      className={`rounded-xl transition-colors ${
        !readOnly && isOver
          ? 'bg-[#EEF2FC]/50 ring-2 ring-[#2255D6]/40'
          : ''
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between px-3">
        <h2
          className={`text-xs font-semibold tabular-nums ${PRIORITY_HEADING_STYLES[priority]}`}
        >
          {label} ({items.length})
        </h2>
      </div>

      <SortableContext
        items={readOnly ? [] : items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#C6CDD7] bg-[#FAFBFD] px-4 py-4 text-center text-xs text-[#5A6472]">
            Drop here to set priority to {label}
          </div>
        ) : (
          <ul className="border-t border-[#EEF0F3]">
            {items.map((item, idx) => (
              <ItemRow
                key={item.id}
                item={item}
                readOnly={readOnly}
                draggable={!readOnly}
                index={idx}
                groupSize={items.length}
                onToggleDone={onToggleDone}
                onUpdateDetails={onUpdateDetails}
                onChangePriority={onChangePriority}
                onMove={onMove}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </SortableContext>
    </section>
  );
}
