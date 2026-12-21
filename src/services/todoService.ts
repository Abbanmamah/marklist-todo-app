import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { ItemOrderUpdate, Priority, TodoItem, TodoList } from '../types';
import {
  isValidPriority,
  normalizeEmail,
  normalizePriority,
  normalizeSortOrder,
  sortTodoItems,
  sortTodoLists,
  validateItemText,
  validateListName,
} from '../utils/todoRules';

const MAX_LISTS_QUERY = 100;
const MAX_ITEMS_QUERY = 500;
const BATCH_CHUNK = 400;

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  return Date.now();
}

export function subscribeToLists(
  uid: string,
  currentUserEmail: string,
  onData: (lists: TodoList[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/lists`;
  const q = query(collection(db, path), limit(MAX_LISTS_QUERY));
  const fallbackOwnerEmail = normalizeEmail(currentUserEmail);

  return onSnapshot(
    q,
    (snapshot) => {
      const lists: TodoList[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        const hasExplicitOwner =
          typeof data.ownerId === 'string' &&
          data.ownerId.length > 0 &&
          typeof data.ownerEmail === 'string';

        return {
          id: snap.id,
          name: typeof data.name === 'string' ? data.name : '',
          ownerId: typeof data.ownerId === 'string' && data.ownerId ? data.ownerId : uid,
          ownerEmail:
            typeof data.ownerEmail === 'string' && data.ownerEmail
              ? normalizeEmail(data.ownerEmail)
              : fallbackOwnerEmail,
          hasExplicitOwner,
          myRole: 'owner',
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(sortTodoLists(lists));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Automatically backfills ownerId and ownerEmail on legacy list documents
 * created before list sharing existed. Preserves all existing data.
 */
export async function backfillLegacyListOwner(
  uid: string,
  listId: string,
  ownerEmail: string
): Promise<void> {
  const path = `users/${uid}/lists/${listId}`;
  try {
    await updateDoc(doc(db, path), {
      ownerId: uid,
      ownerEmail: normalizeEmail(ownerEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToItems(
  ownerId: string,
  listId: string,
  onData: (items: TodoItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${ownerId}/lists/${listId}/items`;
  const q = query(collection(db, path), limit(MAX_ITEMS_QUERY));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: TodoItem[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        const createdAtMs = toMillis(data.createdAt);
        const hasExplicitPriority = isValidPriority(data.priority);
        const hasExplicitSortOrder =
          typeof data.sortOrder === 'number' && Number.isFinite(data.sortOrder);

        return {
          id: snap.id,
          text: typeof data.text === 'string' ? data.text : '',
          done: Boolean(data.done),
          priority: normalizePriority(data.priority),
          sortOrder: normalizeSortOrder(data.sortOrder, createdAtMs),
          hasExplicitPriority,
          hasExplicitSortOrder,
          createdAtMs,
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(sortTodoItems(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchOpenItemCount(ownerId: string, listId: string): Promise<number> {
  const path = `users/${ownerId}/lists/${listId}/items`;
  try {
    const q = query(collection(db, path), where('done', '==', false));
    const snapshot = await getCountFromServer(q);
    return snapshot.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createList(
  uid: string,
  ownerEmail: string,
  rawName: string
): Promise<string> {
  const check = validateListName(rawName);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a list name.');
  }

  const path = `users/${uid}/lists`;
  try {
    const docRef = await addDoc(collection(db, path), {
      name: check.value,
      ownerId: uid,
      ownerEmail: normalizeEmail(ownerEmail),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameList(
  ownerId: string,
  ownerEmail: string,
  list: TodoList,
  rawName: string
): Promise<void> {
  const check = validateListName(rawName);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a list name.');
  }

  const path = `users/${ownerId}/lists/${list.id}`;
  try {
    const payload = list.hasExplicitOwner
      ? {
          name: check.value,
          updatedAt: serverTimestamp(),
        }
      : {
          name: check.value,
          ownerId,
          ownerEmail: normalizeEmail(ownerEmail),
          updatedAt: serverTimestamp(),
        };
    await updateDoc(doc(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteListWithItems(ownerId: string, listId: string): Promise<void> {
  const itemsPath = `users/${ownerId}/lists/${listId}/items`;
  const membersPath = `users/${ownerId}/lists/${listId}/members`;
  const listPath = `users/${ownerId}/lists/${listId}`;

  try {
    // 1. Remove all invitations belonging to this list owned by ownerId
    const inviteSnap = await getDocs(
      query(collection(db, 'invitations'), where('ownerId', '==', ownerId), limit(200))
    );
    const matchingInvites = inviteSnap.docs.filter((d) => d.data().listId === listId);
    for (let i = 0; i < matchingInvites.length; i += BATCH_CHUNK) {
      const batch = writeBatch(db);
      for (const invDoc of matchingInvites.slice(i, i + BATCH_CHUNK)) {
        batch.delete(invDoc.ref);
      }
      await batch.commit();
    }

    // 2. Remove all member docs and their private membership pointers
    const membersSnap = await getDocs(query(collection(db, membersPath), limit(100)));
    if (!membersSnap.empty) {
      const batch = writeBatch(db);
      for (const memberDoc of membersSnap.docs) {
        batch.delete(doc(db, `users/${memberDoc.id}/memberships/${listId}`));
        batch.delete(memberDoc.ref);
      }
      await batch.commit();
    }

    // 3. Delete all items in chunks, deleting the list doc in the final batch
    let hasMore = true;
    while (hasMore) {
      const snap = await getDocs(query(collection(db, itemsPath), limit(BATCH_CHUNK)));
      if (snap.empty) {
        hasMore = false;
        break;
      }
      const batch = writeBatch(db);
      for (const itemDoc of snap.docs) {
        batch.delete(itemDoc.ref);
      }
      if (snap.size < BATCH_CHUNK) {
        batch.delete(doc(db, listPath));
        await batch.commit();
        return;
      }
      await batch.commit();
    }

    await deleteDoc(doc(db, listPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, listPath);
  }
}

export async function createItem(
  ownerId: string,
  listId: string,
  rawText: string,
  priority: Priority,
  sortOrder: number
): Promise<string> {
  const check = validateItemText(rawText);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a task before adding it.');
  }

  const safePriority = normalizePriority(priority);
  const path = `users/${ownerId}/lists/${listId}/items`;
  try {
    const docRef = await addDoc(collection(db, path), {
      text: check.value,
      done: false,
      priority: safePriority,
      sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateItemDetails(
  ownerId: string,
  listId: string,
  item: TodoItem,
  rawText: string,
  nextPriority: Priority,
  nextSortOrder?: number
): Promise<void> {
  const check = validateItemText(rawText);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a task.');
  }

  const path = `users/${ownerId}/lists/${listId}/items/${item.id}`;
  const safePriority = normalizePriority(nextPriority);
  const sortOrderToWrite =
    typeof nextSortOrder === 'number' && Number.isFinite(nextSortOrder)
      ? nextSortOrder
      : item.sortOrder;

  try {
    // Always write priority and sortOrder so legacy items are upgraded in place.
    await updateDoc(doc(db, path), {
      text: check.value,
      priority: safePriority,
      sortOrder: sortOrderToWrite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleItemDone(
  ownerId: string,
  listId: string,
  item: TodoItem,
  done: boolean
): Promise<void> {
  const path = `users/${ownerId}/lists/${listId}/items/${item.id}`;
  try {
    // Upgrade legacy items without priority/sortOrder in place when toggled.
    await updateDoc(doc(db, path), {
      done,
      priority: item.priority,
      sortOrder: item.sortOrder,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function batchUpdateItemOrders(
  ownerId: string,
  listId: string,
  updates: ItemOrderUpdate[]
): Promise<void> {
  if (updates.length === 0) return;

  const basePath = `users/${ownerId}/lists/${listId}/items`;
  try {
    for (let i = 0; i < updates.length; i += BATCH_CHUNK) {
      const chunk = updates.slice(i, i + BATCH_CHUNK);
      const batch = writeBatch(db);
      for (const update of chunk) {
        batch.update(doc(db, basePath, update.id), {
          priority: normalizePriority(update.priority),
          sortOrder: update.sortOrder,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, basePath);
  }
}

export async function deleteItem(
  ownerId: string,
  listId: string,
  itemId: string
): Promise<void> {
  const path = `users/${ownerId}/lists/${listId}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
