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
import type { TodoItem, TodoList } from '../types';
import { sortTodoItems, sortTodoLists, validateItemText, validateListName } from '../utils/todoRules';

const MAX_LISTS_QUERY = 100;
const MAX_ITEMS_QUERY = 500;
const DELETE_BATCH_CHUNK = 400;

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  return Date.now();
}

export function subscribeToLists(
  uid: string,
  onData: (lists: TodoList[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/lists`;
  const q = query(collection(db, path), limit(MAX_LISTS_QUERY));

  return onSnapshot(
    q,
    (snapshot) => {
      const lists: TodoList[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        return {
          id: snap.id,
          name: typeof data.name === 'string' ? data.name : '',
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

export function subscribeToItems(
  uid: string,
  listId: string,
  onData: (items: TodoItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/lists/${listId}/items`;
  const q = query(collection(db, path), limit(MAX_ITEMS_QUERY));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: TodoItem[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        return {
          id: snap.id,
          text: typeof data.text === 'string' ? data.text : '',
          done: Boolean(data.done),
          createdAtMs: toMillis(data.createdAt),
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

export async function fetchOpenItemCount(uid: string, listId: string): Promise<number> {
  const path = `users/${uid}/lists/${listId}/items`;
  try {
    const q = query(collection(db, path), where('done', '==', false));
    const snapshot = await getCountFromServer(q);
    return snapshot.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createList(uid: string, rawName: string): Promise<string> {
  const check = validateListName(rawName);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a list name.');
  }

  const path = `users/${uid}/lists`;
  try {
    const docRef = await addDoc(collection(db, path), {
      name: check.value,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameList(
  uid: string,
  listId: string,
  rawName: string
): Promise<void> {
  const check = validateListName(rawName);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a list name.');
  }

  const path = `users/${uid}/lists/${listId}`;
  try {
    await updateDoc(doc(db, path), {
      name: check.value,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteListWithItems(uid: string, listId: string): Promise<void> {
  const itemsPath = `users/${uid}/lists/${listId}/items`;
  const listPath = `users/${uid}/lists/${listId}`;

  try {
    // Delete all child items in bounded chunks so large lists never exceed the 500-op batch limit.
    let hasMore = true;
    while (hasMore) {
      const snap = await getDocs(query(collection(db, itemsPath), limit(DELETE_BATCH_CHUNK)));
      if (snap.empty) {
        hasMore = false;
        break;
      }
      const batch = writeBatch(db);
      for (const itemDoc of snap.docs) {
        batch.delete(itemDoc.ref);
      }
      if (snap.size < DELETE_BATCH_CHUNK) {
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
  uid: string,
  listId: string,
  rawText: string
): Promise<string> {
  const check = validateItemText(rawText);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a task before adding it.');
  }

  const path = `users/${uid}/lists/${listId}/items`;
  try {
    const docRef = await addDoc(collection(db, path), {
      text: check.value,
      done: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateItemText(
  uid: string,
  listId: string,
  itemId: string,
  rawText: string
): Promise<void> {
  const check = validateItemText(rawText);
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a task.');
  }

  const path = `users/${uid}/lists/${listId}/items/${itemId}`;
  try {
    await updateDoc(doc(db, path), {
      text: check.value,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleItemDone(
  uid: string,
  listId: string,
  itemId: string,
  done: boolean
): Promise<void> {
  const path = `users/${uid}/lists/${listId}/items/${itemId}`;
  try {
    await updateDoc(doc(db, path), {
      done,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteItem(
  uid: string,
  listId: string,
  itemId: string
): Promise<void> {
  const path = `users/${uid}/lists/${listId}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
