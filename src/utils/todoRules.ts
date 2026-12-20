import type { TodoItem, TodoList, ValidationResult } from '../types';

// Constants synced with firebase-blueprint.json schema boundaries
export const LIMITS = {
  LIST_NAME_MIN: 1,
  LIST_NAME_MAX: 100,
  ITEM_TEXT_MIN: 1,
  ITEM_TEXT_MAX: 300,
  PASSWORD_MIN: 6,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

/**
 * Sorts items with open items first, then completed items.
 * Within each group, oldest items appear first (stable tiebreaker by id).
 */
export function sortTodoItems(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) {
      return a.done ? 1 : -1;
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

export function partitionTodoItems(items: TodoItem[]): {
  openItems: TodoItem[];
  doneItems: TodoItem[];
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
  return { openItems, doneItems };
}
