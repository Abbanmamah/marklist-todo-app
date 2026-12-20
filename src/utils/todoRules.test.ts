import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countOpenItems,
  formatOpenLabel,
  LIMITS,
  partitionTodoItems,
  sortTodoItems,
  validateEmail,
  validateItemText,
  validateListName,
  validatePassword,
} from './todoRules';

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

test('sortTodoItems places open items before done and oldest first inside each group', () => {
  const items = [
    { id: 'done-late', text: 'D2', done: true, createdAtMs: 400, updatedAtMs: 400 },
    { id: 'open-late', text: 'O2', done: false, createdAtMs: 300, updatedAtMs: 300 },
    { id: 'done-early', text: 'D1', done: true, createdAtMs: 100, updatedAtMs: 100 },
    { id: 'open-early', text: 'O1', done: false, createdAtMs: 200, updatedAtMs: 200 },
    { id: 'open-tie-a', text: 'OA', done: false, createdAtMs: 200, updatedAtMs: 200 },
  ];

  const sorted = sortTodoItems(items);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ['open-early', 'open-tie-a', 'open-late', 'done-early', 'done-late']
  );
});

test('partitionTodoItems splits open and done items cleanly and preserves order', () => {
  const items = [
    { id: '2', text: 'Done task', done: true, createdAtMs: 10, updatedAtMs: 10 },
    { id: '1', text: 'Open task', done: false, createdAtMs: 20, updatedAtMs: 20 },
  ];
  const { openItems, doneItems } = partitionTodoItems(items);
  assert.equal(openItems.length, 1);
  assert.equal(openItems[0].id, '1');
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
