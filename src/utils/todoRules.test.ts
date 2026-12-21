import test from 'node:test';
import assert from 'node:assert/strict';
import type { TodoItem } from '../types';
import {
  buildInvitationId,
  computeKeyboardMoveUpdates,
  computeMoveUpdates,
  countOpenItems,
  formatOpenLabel,
  getNextSortOrderForGroup,
  getRoleDisplayLabel,
  getRoleOptionLabel,
  groupOpenItemsByPriority,
  isValidPriority,
  LIMITS,
  normalizeEmail,
  normalizePriority,
  normalizeSortOrder,
  partitionTodoItems,
  sortTodoItems,
  validateEmail,
  validateInviteEmail,
  validateItemText,
  validateListName,
  validatePassword,
} from './todoRules';

function makeItem(overrides: Partial<TodoItem> & Pick<TodoItem, 'id'>): TodoItem {
  return {
    text: overrides.id,
    done: false,
    priority: 'medium',
    sortOrder: 1000,
    hasExplicitPriority: true,
    hasExplicitSortOrder: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

test('validateEmail rejects empty and malformed emails and accepts valid ones', () => {
  assert.equal(validateEmail('').valid, false);
  assert.equal(validateEmail('   ').valid, false);
  assert.equal(validateEmail('not-an-email').valid, false);
  assert.equal(validateEmail('name@domain').valid, false);
  assert.deepEqual(validateEmail('  alex@example.com  '), {
    valid: true,
    value: 'alex@example.com',
    error: null,
  });
});

test('validatePassword enforces required field and signup minimum length', () => {
  assert.equal(validatePassword('', 'login').valid, false);
  assert.equal(validatePassword('123', 'login').valid, true);
  assert.equal(validatePassword('12345', 'signup').valid, false);
  assert.equal(validatePassword('123456', 'signup').valid, true);
});

test('validateListName trims input, rejects blanks, and enforces maxLength', () => {
  assert.equal(validateListName('').valid, false);
  assert.equal(validateListName('   \t  ').valid, false);
  assert.equal(validateListName('a'.repeat(LIMITS.LIST_NAME_MAX + 1)).valid, false);
  assert.equal(validateListName('a'.repeat(LIMITS.LIST_NAME_MAX)).valid, true);
  assert.deepEqual(validateListName('  Groceries  '), {
    valid: true,
    value: 'Groceries',
    error: null,
  });
});

test('validateItemText trims input, rejects blanks, and enforces maxLength', () => {
  assert.equal(validateItemText('').valid, false);
  assert.equal(validateItemText('   ').valid, false);
  assert.equal(validateItemText('x'.repeat(LIMITS.ITEM_TEXT_MAX + 1)).valid, false);
  assert.equal(validateItemText('x'.repeat(LIMITS.ITEM_TEXT_MAX)).valid, true);
  assert.deepEqual(validateItemText('  Buy milk  '), {
    valid: true,
    value: 'Buy milk',
    error: null,
  });
});

test('priority validation and legacy defaults behave safely', () => {
  assert.equal(isValidPriority('urgent'), true);
  assert.equal(isValidPriority('high'), true);
  assert.equal(isValidPriority('medium'), true);
  assert.equal(isValidPriority('low'), true);
  assert.equal(isValidPriority('critical'), false);
  assert.equal(isValidPriority(undefined), false);

  assert.equal(normalizePriority(undefined), 'medium');
  assert.equal(normalizePriority('invalid'), 'medium');
  assert.equal(normalizePriority('urgent'), 'urgent');

  assert.equal(normalizeSortOrder(undefined, 5000), 5000);
  assert.equal(normalizeSortOrder(Number.NaN, 5000), 5000);
  assert.equal(normalizeSortOrder(2000, 5000), 2000);
});

test('sortTodoItems orders open items by priority then sortOrder, then done oldest first', () => {
  const items: TodoItem[] = [
    makeItem({ id: 'done-late', done: true, priority: 'urgent', createdAtMs: 400 }),
    makeItem({ id: 'low-1', priority: 'low', sortOrder: 1000, createdAtMs: 100 }),
    makeItem({ id: 'urgent-2', priority: 'urgent', sortOrder: 2000, createdAtMs: 200 }),
    makeItem({ id: 'done-early', done: true, priority: 'low', createdAtMs: 100 }),
    makeItem({ id: 'med-1', priority: 'medium', sortOrder: 1000, createdAtMs: 150 }),
    makeItem({ id: 'urgent-1', priority: 'urgent', sortOrder: 1000, createdAtMs: 300 }),
    makeItem({ id: 'high-1', priority: 'high', sortOrder: 1000, createdAtMs: 250 }),
  ];

  assert.deepEqual(
    sortTodoItems(items).map((item) => item.id),
    ['urgent-1', 'urgent-2', 'high-1', 'med-1', 'low-1', 'done-early', 'done-late']
  );
});

test('legacy items without explicit priority/sortOrder group under medium ordered by createdAt', () => {
  const legacyItems: TodoItem[] = [
    makeItem({
      id: 'legacy-newer',
      priority: normalizePriority(undefined),
      sortOrder: normalizeSortOrder(undefined, 2000),
      hasExplicitPriority: false,
      hasExplicitSortOrder: false,
      createdAtMs: 2000,
    }),
    makeItem({
      id: 'legacy-older',
      priority: normalizePriority(undefined),
      sortOrder: normalizeSortOrder(undefined, 1000),
      hasExplicitPriority: false,
      hasExplicitSortOrder: false,
      createdAtMs: 1000,
    }),
  ];

  const grouped = groupOpenItemsByPriority(legacyItems);
  assert.deepEqual(
    grouped.medium.map((item) => item.id),
    ['legacy-older', 'legacy-newer']
  );
  assert.equal(grouped.urgent.length, 0);
  assert.equal(grouped.high.length, 0);
  assert.equal(grouped.low.length, 0);
});

test('computeMoveUpdates reorders within a group and moves across priority groups', () => {
  const initialGroups = groupOpenItemsByPriority([
    makeItem({ id: 'u1', priority: 'urgent', sortOrder: 1000 }),
    makeItem({ id: 'u2', priority: 'urgent', sortOrder: 2000 }),
    makeItem({ id: 'u3', priority: 'urgent', sortOrder: 3000 }),
    makeItem({ id: 'l1', priority: 'low', sortOrder: 1000 }),
  ]);

  // Reorder within Urgent: move u1 to bottom (index 2)
  const reordered = computeMoveUpdates(initialGroups, 'u1', 'urgent', 2);
  assert.deepEqual(
    reordered.nextGroups.urgent.map((item) => item.id),
    ['u2', 'u3', 'u1']
  );
  assert.deepEqual(
    reordered.nextGroups.urgent.map((item) => item.sortOrder),
    [1000, 2000, 3000]
  );
  assert.equal(reordered.updates.length, 3);

  // Move across groups: move l1 from Low to top of Urgent
  const crossed = computeMoveUpdates(reordered.nextGroups, 'l1', 'urgent', 0);
  assert.deepEqual(
    crossed.nextGroups.urgent.map((item) => item.id),
    ['l1', 'u2', 'u3', 'u1']
  );
  assert.equal(crossed.nextGroups.low.length, 0);
  assert.equal(crossed.updates.find((u) => u.id === 'l1')?.priority, 'urgent');
  assert.equal(crossed.updates.find((u) => u.id === 'l1')?.sortOrder, 1000);
});

test('computeKeyboardMoveUpdates swaps adjacent items and no-ops at edges', () => {
  const groups = groupOpenItemsByPriority([
    makeItem({ id: 'h1', priority: 'high', sortOrder: 1000 }),
    makeItem({ id: 'h2', priority: 'high', sortOrder: 2000 }),
  ]);

  const edgeUp = computeKeyboardMoveUpdates(groups, 'h1', 'up');
  assert.equal(edgeUp.updates.length, 0);

  const moveDown = computeKeyboardMoveUpdates(groups, 'h1', 'down');
  assert.deepEqual(
    moveDown.nextGroups.high.map((item) => item.id),
    ['h2', 'h1']
  );
  assert.equal(moveDown.updates.length, 2);

  const moveUp = computeKeyboardMoveUpdates(moveDown.nextGroups, 'h1', 'up');
  assert.deepEqual(
    moveUp.nextGroups.high.map((item) => item.id),
    ['h1', 'h2']
  );
});

test('getNextSortOrderForGroup appends cleanly after max sortOrder', () => {
  assert.equal(getNextSortOrderForGroup([]), 1000);
  assert.equal(
    getNextSortOrderForGroup([{ sortOrder: 1000 }, { sortOrder: 4500 }]),
    5500
  );
});

test('partitionTodoItems splits open and done items cleanly with priority groups', () => {
  const items: TodoItem[] = [
    makeItem({ id: '2', text: 'Done task', done: true, priority: 'high', createdAtMs: 10 }),
    makeItem({ id: '1', text: 'Open task', done: false, priority: 'urgent', createdAtMs: 20 }),
  ];
  const { openItems, doneItems, openGroups } = partitionTodoItems(items);
  assert.equal(openItems.length, 1);
  assert.equal(openGroups.urgent.length, 1);
  assert.equal(doneItems.length, 1);
  assert.equal(doneItems[0].id, '2');
});

test('countOpenItems and formatOpenLabel compute accurate counts', () => {
  assert.equal(countOpenItems([]), 0);
  assert.equal(
    countOpenItems([{ done: false }, { done: true }, { done: false }, { done: false }]),
    3
  );
  assert.equal(formatOpenLabel(3), '3 open');
  assert.equal(formatOpenLabel(0), '0 open');
  assert.equal(formatOpenLabel(-2), '0 open');
});

test('normalizeEmail, buildInvitationId, and validateInviteEmail handle sharing rules cleanly', () => {
  assert.equal(normalizeEmail('  Alice@Example.COM  '), 'alice@example.com');
  assert.equal(buildInvitationId('list123', '  Bob@Example.COM '), 'list123__bob@example.com');

  assert.equal(validateInviteEmail('', 'owner@example.com', []).valid, false);
  assert.equal(validateInviteEmail('bad-email', 'owner@example.com', []).valid, false);

  const selfInvite = validateInviteEmail('Owner@Example.com', 'owner@example.com', []);
  assert.equal(selfInvite.valid, false);
  assert.match(selfInvite.error ?? '', /yourself/i);

  const existingMember = validateInviteEmail('Bob@Example.com', 'owner@example.com', [
    'bob@example.com',
  ]);
  assert.equal(existingMember.valid, false);
  assert.match(existingMember.error ?? '', /already a member/i);

  const valid = validateInviteEmail('  Carol@Example.COM ', 'owner@example.com', [
    'bob@example.com',
  ]);
  assert.deepEqual(valid, {
    valid: true,
    value: 'carol@example.com',
    error: null,
  });

  assert.equal(getRoleDisplayLabel('owner'), 'Owner');
  assert.equal(getRoleDisplayLabel('editor'), 'Editor');
  assert.equal(getRoleDisplayLabel('viewer'), 'Viewer');
  assert.equal(getRoleOptionLabel('editor'), 'Can work (Editor)');
  assert.equal(getRoleOptionLabel('viewer'), 'Can view (Viewer)');
});
