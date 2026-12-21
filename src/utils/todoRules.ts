import type { ItemOrderUpdate, Priority, TodoItem, TodoList, ValidationResult } from '../types';

// Constants synced with firebase-blueprint.json schema boundaries
export const LIMITS = {
  LIST_NAME_MIN: 1,
  LIST_NAME_MAX: 100,
  ITEM_TEXT_MIN: 1,
  ITEM_TEXT_MAX: 300,
  EMAIL_MAX: 254,
  DISPLAY_NAME_MAX: 100,
  PASSWORD_MIN: 6,
} as const;

export const PRIORITY_ORDER: readonly Priority[] = ['urgent', 'high', 'medium', 'low'];

export const PRIORITY_LABELS: Record<Priority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const SORT_ORDER_STEP = 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidPriority(value: unknown): value is Priority {
  return value === 'low' || value === 'medium' || value === 'high' || value === 'urgent';
}

export function normalizePriority(value: unknown): Priority {
  return isValidPriority(value) ? value : 'medium';
}

export function normalizeSortOrder(value: unknown, fallbackCreatedAtMs: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallbackCreatedAtMs;
}

export function validateEmail(raw: string): ValidationResult {
  const value = raw.trim();
  if (!value) {
    return { valid: false, value, error: 'Please enter your email address.' };
  }
  if (!EMAIL_PATTERN.test(value)) {
    return { valid: false, value, error: 'Please enter a valid email address.' };
  }
  return { valid: true, value, error: null };
}

export function validatePassword(
  raw: string,
  mode: 'login' | 'signup'
): ValidationResult {
  if (!raw) {
    return { valid: false, value: '', error: 'Please enter your password.' };
  }
  if (mode === 'signup' && raw.length < LIMITS.PASSWORD_MIN) {
    return {
      valid: false,
      value: raw,
      error: `Password must be at least ${LIMITS.PASSWORD_MIN} characters long.`,
    };
  }
  return { valid: true, value: raw, error: null };
}

export function validateListName(raw: string): ValidationResult {
  const value = raw.trim();
  if (value.length < LIMITS.LIST_NAME_MIN) {
    return { valid: false, value, error: 'Please enter a list name.' };
  }
  if (value.length > LIMITS.LIST_NAME_MAX) {
    return {
      valid: false,
      value,
      error: `List name must be ${LIMITS.LIST_NAME_MAX} characters or fewer.`,
    };
  }
  return { valid: true, value, error: null };
}

export function validateItemText(raw: string): ValidationResult {
  const value = raw.trim();
  if (value.length < LIMITS.ITEM_TEXT_MIN) {
    return { valid: false, value, error: 'Please enter a task before adding it.' };
  }
  if (value.length > LIMITS.ITEM_TEXT_MAX) {
    return {
      valid: false,
      value,
      error: `Task text must be ${LIMITS.ITEM_TEXT_MAX} characters or fewer.`,
    };
  }
  return { valid: true, value, error: null };
}

function compareWithinGroup(a: TodoItem, b: TodoItem): number {
  if (a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }
  if (a.createdAtMs !== b.createdAtMs) {
    return a.createdAtMs - b.createdAtMs;
  }
  return a.id.localeCompare(b.id);
}

function compareByPriorityRank(a: TodoItem, b: TodoItem): number {
  return PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority);
}

/**
 * Sorts items with open items first (ordered Urgent -> High -> Medium -> Low,
 * and by sortOrder / createdAt within each group), then completed items
 * (oldest first).
 */
export function sortTodoItems(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) {
      return a.done ? 1 : -1;
    }
    if (!a.done) {
      const rankDiff = compareByPriorityRank(a, b);
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return compareWithinGroup(a, b);
    }
    if (a.createdAtMs !== b.createdAtMs) {
      return a.createdAtMs - b.createdAtMs;
    }
    return a.id.localeCompare(b.id);
  });
}

/**
 * Sorts lists oldest-created first so order stays predictable across refreshes.
 */
export function sortTodoLists(lists: TodoList[]): TodoList[] {
  return [...lists].sort((a, b) => {
    if (a.createdAtMs !== b.createdAtMs) {
      return a.createdAtMs - b.createdAtMs;
    }
    return a.id.localeCompare(b.id);
  });
}

export function countOpenItems(items: Pick<TodoItem, 'done'>[]): number {
  let count = 0;
  for (const item of items) {
    if (!item.done) {
      count += 1;
    }
  }
  return count;
}

export function formatOpenLabel(openCount: number): string {
  const safeCount = Math.max(0, Math.floor(openCount));
  return `${safeCount} open`;
}

export function groupOpenItemsByPriority(
  items: TodoItem[]
): Record<Priority, TodoItem[]> {
  const groups: Record<Priority, TodoItem[]> = {
    urgent: [],
    high: [],
    medium: [],
    low: [],
  };

  for (const item of items) {
    if (!item.done) {
      groups[normalizePriority(item.priority)].push(item);
    }
  }

  for (const priority of PRIORITY_ORDER) {
    groups[priority].sort(compareWithinGroup);
  }

  return groups;
}

export function partitionTodoItems(items: TodoItem[]): {
  openItems: TodoItem[];
  doneItems: TodoItem[];
  openGroups: Record<Priority, TodoItem[]>;
} {
  const sorted = sortTodoItems(items);
  const openItems: TodoItem[] = [];
  const doneItems: TodoItem[] = [];
  for (const item of sorted) {
    if (item.done) {
      doneItems.push(item);
    } else {
      openItems.push(item);
    }
  }
  return {
    openItems,
    doneItems,
    openGroups: groupOpenItemsByPriority(openItems),
  };
}

export function getNextSortOrderForGroup(groupItems: Pick<TodoItem, 'sortOrder'>[]): number {
  if (groupItems.length === 0) {
    return SORT_ORDER_STEP;
  }
  let maxOrder = groupItems[0].sortOrder;
  for (const item of groupItems) {
    if (item.sortOrder > maxOrder) {
      maxOrder = item.sortOrder;
    }
  }
  return maxOrder + SORT_ORDER_STEP;
}

/**
 * Computes the next priority-grouped ordering and minimal Firestore updates
 * when moving an open item within its group or across priority groups.
 * Also upgrades any legacy items lacking explicit priority/sortOrder in
 * affected groups so ordering stays consistent.
 */
export function computeMoveUpdates(
  openGroups: Record<Priority, TodoItem[]>,
  itemId: string,
  targetPriority: Priority,
  targetIndex: number
): { nextGroups: Record<Priority, TodoItem[]>; updates: ItemOrderUpdate[] } {
  let sourcePriority: Priority | null = null;
  let sourceIndex = -1;
  let movingItem: TodoItem | null = null;

  for (const priority of PRIORITY_ORDER) {
    const idx = openGroups[priority].findIndex((entry) => entry.id === itemId);
    if (idx !== -1) {
      sourcePriority = priority;
      sourceIndex = idx;
      movingItem = openGroups[priority][idx];
      break;
    }
  }

  if (!sourcePriority || !movingItem) {
    return { nextGroups: openGroups, updates: [] };
  }

  const nextGroups: Record<Priority, TodoItem[]> = {
    urgent: [...openGroups.urgent],
    high: [...openGroups.high],
    medium: [...openGroups.medium],
    low: [...openGroups.low],
  };

  // Remove from source group
  nextGroups[sourcePriority].splice(sourceIndex, 1);

  // Clamp destination index cleanly inside target list
  const clampedIndex = Math.max(0, Math.min(targetIndex, nextGroups[targetPriority].length));

  // No-op check when staying at same position in same group with explicit fields
  if (
    sourcePriority === targetPriority &&
    clampedIndex === sourceIndex &&
    movingItem.hasExplicitPriority &&
    movingItem.hasExplicitSortOrder
  ) {
    return { nextGroups: openGroups, updates: [] };
  }

  const updatedMoving: TodoItem = {
    ...movingItem,
    priority: targetPriority,
  };
  nextGroups[targetPriority].splice(clampedIndex, 0, updatedMoving);

  const affectedPriorities =
    sourcePriority === targetPriority ? [targetPriority] : [sourcePriority, targetPriority];
  const updates: ItemOrderUpdate[] = [];

  for (const priority of affectedPriorities) {
    const group = nextGroups[priority];
    for (let i = 0; i < group.length; i += 1) {
      const entry = group[i];
      const nextSortOrder = (i + 1) * SORT_ORDER_STEP;
      const needsWrite =
        entry.id === itemId ||
        entry.priority !== priority ||
        entry.sortOrder !== nextSortOrder ||
        !entry.hasExplicitPriority ||
        !entry.hasExplicitSortOrder;

      group[i] = {
        ...entry,
        priority,
        sortOrder: nextSortOrder,
        hasExplicitPriority: true,
        hasExplicitSortOrder: true,
      };

      if (needsWrite) {
        updates.push({
          id: entry.id,
          priority,
          sortOrder: nextSortOrder,
        });
      }
    }
  }

  return { nextGroups, updates };
}

/**
 * Keyboard accessibility helper for moving an item one position up or down
 * within its current priority group.
 */
export function computeKeyboardMoveUpdates(
  openGroups: Record<Priority, TodoItem[]>,
  itemId: string,
  direction: 'up' | 'down'
): { nextGroups: Record<Priority, TodoItem[]>; updates: ItemOrderUpdate[] } {
  for (const priority of PRIORITY_ORDER) {
    const group = openGroups[priority];
    const index = group.findIndex((entry) => entry.id === itemId);
    if (index === -1) continue;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= group.length) {
      return { nextGroups: openGroups, updates: [] };
    }
    return computeMoveUpdates(openGroups, itemId, priority, targetIndex);
  }
  return { nextGroups: openGroups, updates: [] };
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function buildInvitationId(listId: string, rawEmail: string): string {
  return `${listId}__${normalizeEmail(rawEmail)}`;
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().slice(0, LIMITS.DISPLAY_NAME_MAX);
}

export function validateInviteEmail(
  rawEmail: string,
  ownerEmail: string,
  existingMemberEmails: readonly string[]
): ValidationResult {
  const value = normalizeEmail(rawEmail);
  if (!value) {
    return { valid: false, value, error: 'Please enter an email address to invite.' };
  }
  if (value.length > LIMITS.EMAIL_MAX || !EMAIL_PATTERN.test(value)) {
    return { valid: false, value, error: 'Please enter a valid email address.' };
  }
  const normalizedOwner = normalizeEmail(ownerEmail);
  if (normalizedOwner && value === normalizedOwner) {
    return {
      valid: false,
      value,
      error: 'You cannot invite yourself to your own list.',
    };
  }
  const memberSet = new Set(existingMemberEmails.map(normalizeEmail));
  if (memberSet.has(value)) {
    return {
      valid: false,
      value,
      error: 'This person is already a member of this list.',
    };
  }
  return { valid: true, value, error: null };
}

export function getRoleDisplayLabel(role: 'owner' | 'editor' | 'viewer'): string {
  if (role === 'owner') return 'Owner';
  if (role === 'editor') return 'Editor';
  return 'Viewer';
}

export function getRoleOptionLabel(role: 'editor' | 'viewer'): string {
  return role === 'editor' ? 'Can work (Editor)' : 'Can view (Viewer)';
}

