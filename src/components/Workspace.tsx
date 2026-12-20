import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Loader2, Menu, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createItem,
  createList,
  deleteItem,
  deleteListWithItems,
  fetchOpenItemCount,
  renameList,
  subscribeToItems,
  subscribeToLists,
  toggleItemDone,
  updateItemText,
} from '../services/todoService';
import type { TodoItem, TodoList } from '../types';
import { getAuthErrorMessage, getFriendlyDataError } from '../utils/authErrors';
import {
  countOpenItems,
  LIMITS,
  partitionTodoItems,
  validateItemText,
} from '../utils/todoRules';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { CreateListDialog } from './CreateListDialog';
import { ItemRow } from './ItemRow';
import { ListHeader } from './ListHeader';
import { Sidebar } from './Sidebar';

export function Workspace() {
  const { user, logOut } = useAuth();
  const { listId } = useParams<{ listId?: string }>();
  const navigate = useNavigate();

  const uid = user?.uid ?? '';
  const userEmail = user?.email ?? '';

  const [lists, setLists] = useState<TodoList[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [listsError, setListsError] = useState<string | null>(null);

  const [items, setItems] = useState<TodoItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const [openCounts, setOpenCounts] = useState<Record<string, number | undefined>>({});
  const fetchedCountIdsRef = useRef<Set<string>>(new Set());

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingList, setDeletingList] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [newItemText, setNewItemText] = useState('');
  const [newItemError, setNewItemError] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const addItemInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to all lists belonging strictly to the signed-in user
  useEffect(() => {
    if (!uid) return;
    setListsLoading(true);
    setListsError(null);
    fetchedCountIdsRef.current.clear();

    const unsubscribe = subscribeToLists(
      uid,
      (nextLists) => {
        setLists(nextLists);
        setListsLoading(false);
      },
      (err) => {
        setListsError(
          getFriendlyDataError(err, 'Unable to load your lists. Please refresh and try again.')
        );
        setListsLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  const activeList = useMemo(
    () => (listId ? lists.find((entry) => entry.id === listId) ?? null : null),
    [lists, listId]
  );

  // Redirect bare "/" to the first available list once lists load
  useEffect(() => {
    if (listsLoading || listId) return;
    if (lists.length > 0) {
      navigate(`/lists/${lists[0].id}`, { replace: true });
    }
  }, [listsLoading, listId, lists, navigate]);

  // Subscribe to items for the currently selected list
  useEffect(() => {
    setActionError(null);
    setNewItemError(null);
    setNewItemText('');

    if (!uid || !activeList) {
      setItems([]);
      setItemsLoading(false);
      setItemsError(null);
      return;
    }

    setItemsLoading(true);
    setItemsError(null);

    const unsubscribe = subscribeToItems(
      uid,
      activeList.id,
      (nextItems) => {
        setItems(nextItems);
        setItemsLoading(false);
        setOpenCounts((prev) => ({
          ...prev,
          [activeList.id]: countOpenItems(nextItems),
        }));
      },
      (err) => {
        setItemsError(
          getFriendlyDataError(err, 'Unable to load items for this list. Please try again.')
        );
        setItemsLoading(false);
      }
    );

    return unsubscribe;
  }, [uid, activeList?.id]);

  // Fetch accurate open counts via server aggregate queries for inactive lists
  useEffect(() => {
    if (!uid || lists.length === 0) return;
    let cancelled = false;

    const missing = lists.filter(
      (entry) => entry.id !== activeList?.id && !fetchedCountIdsRef.current.has(entry.id)
    );
    if (missing.length === 0) return;

    for (const entry of missing) {
      fetchedCountIdsRef.current.add(entry.id);
      void fetchOpenItemCount(uid, entry.id)
        .then((count) => {
          if (!cancelled) {
            setOpenCounts((prev) => ({ ...prev, [entry.id]: count }));
          }
        })
        .catch(() => {
          // Non-fatal for sidebar summary; allow retry on next list refresh
          fetchedCountIdsRef.current.delete(entry.id);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [uid, lists, activeList?.id]);

  const { openItems, doneItems } = useMemo(() => partitionTodoItems(items), [items]);
  const openCount = openItems.length;
  const doneCount = doneItems.length;

  const handleCreateList = useCallback(
    async (name: string) => {
      if (!uid) return;
      try {
        const createdId = await createList(uid, name);
        setOpenCounts((prev) => ({ ...prev, [createdId]: 0 }));
        fetchedCountIdsRef.current.add(createdId);
        navigate(`/lists/${createdId}`);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not create your list. Please try again.')
        );
      }
    },
    [uid, navigate]
  );

  const handleRenameList = useCallback(
    async (nextName: string) => {
      if (!uid || !activeList) return;
      try {
        await renameList(uid, activeList.id, nextName);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not rename this list. Please try again.')
        );
      }
    },
    [uid, activeList]
  );

  const handleConfirmDeleteList = useCallback(async () => {
    if (!uid || !activeList) return;
    setDeletingList(true);
    setDeleteError(null);
    const deletingId = activeList.id;
    const remaining = lists.filter((entry) => entry.id !== deletingId);

    try {
      await deleteListWithItems(uid, deletingId);
      setDeleteDialogOpen(false);
      setOpenCounts((prev) => {
        const next = { ...prev };
        delete next[deletingId];
        return next;
      });
      fetchedCountIdsRef.current.delete(deletingId);
      if (remaining.length > 0) {
        navigate(`/lists/${remaining[0].id}`, { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setDeleteError(
        getFriendlyDataError(err, 'Could not delete this list. Please try again.')
      );
    } finally {
      setDeletingList(false);
    }
  }, [uid, activeList, lists, navigate]);

  const handleAddItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!uid || !activeList || addingItem) return;

    const check = validateItemText(newItemText);
    if (!check.valid) {
      setNewItemError(check.error);
      addItemInputRef.current?.focus();
      return;
    }

    setAddingItem(true);
    setNewItemError(null);
    setActionError(null);
    try {
      await createItem(uid, activeList.id, check.value);
      setNewItemText('');
      addItemInputRef.current?.focus();
    } catch (err) {
      setNewItemError(
        getFriendlyDataError(err, 'Could not add this task. Please try again.')
      );
    } finally {
      setAddingItem(false);
    }
  };

  const handleToggleItem = useCallback(
    async (item: TodoItem) => {
      if (!uid || !activeList) return;
      setActionError(null);
      try {
        await toggleItemDone(uid, activeList.id, item.id, !item.done);
      } catch (err) {
        setActionError(
          getFriendlyDataError(err, 'Could not update this item. Please try again.')
        );
      }
    },
    [uid, activeList]
  );

  const handleUpdateItemText = useCallback(
    async (item: TodoItem, nextText: string) => {
      if (!uid || !activeList) return;
      setActionError(null);
      try {
        await updateItemText(uid, activeList.id, item.id, nextText);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not save your changes. Please try again.')
        );
      }
    },
    [uid, activeList]
  );

  const handleDeleteItem = useCallback(
    async (item: TodoItem) => {
      if (!uid || !activeList) return;
      setActionError(null);
      try {
        await deleteItem(uid, activeList.id, item.id);
      } catch (err) {
        setActionError(
          getFriendlyDataError(err, 'Could not delete this item. Please try again.')
        );
      }
    },
    [uid, activeList]
  );

  const handleLogOut = useCallback(async () => {
    setLoggingOut(true);
    setActionError(null);
    try {
      await logOut();
      navigate('/login', { replace: true });
    } catch (err) {
      setActionError(getAuthErrorMessage(err, 'logout'));
      setLoggingOut(false);
    }
  }, [logOut, navigate]);

  const listNotFound = !listsLoading && !listsError && Boolean(listId) && !activeList;

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      {/* Compact mobile top bar (< 15% viewport height) */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E4E7EC] bg-white px-4 md:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open lists menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#14181F] transition-colors hover:bg-[#F1F3F5]"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <span className="truncate font-display text-[15px] font-semibold text-[#14181F]">
          {activeList ? activeList.name : 'Marklist'}
        </span>

        <button
          type="button"
          onClick={() => setCreateDialogOpen(true)}
          aria-label="Create new list"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#2255D6] transition-colors hover:bg-[#EEF2FC]"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <Sidebar
        lists={lists}
        listsLoading={listsLoading}
        activeListId={activeList?.id ?? null}
        openCounts={openCounts}
        userEmail={userEmail}
        mobileOpen={mobileMenuOpen}
        loggingOut={loggingOut}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenCreate={() => setCreateDialogOpen(true)}
        onLogOut={handleLogOut}
      />

      {/* Main content area */}
      <main className="min-w-0 flex-1 bg-white">
        <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8 sm:py-12">
          {listsError && (
            <div
              role="alert"
              className="rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-4 py-3 text-sm text-[#9B1C1C]"
            >
              {listsError}
            </div>
          )}

          {listsLoading ? (
            <div className="space-y-4" role="status" aria-live="polite">
              <div className="h-8 w-48 animate-pulse rounded-lg bg-[#ECEFF3]" />
              <div className="h-4 w-24 animate-pulse rounded bg-[#ECEFF3]" />
              <div className="mt-8 h-12 w-full animate-pulse rounded-lg bg-[#F1F3F5]" />
              <div className="space-y-2 pt-2">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-12 w-full animate-pulse rounded-lg bg-[#F6F7F9]"
                  />
                ))}
              </div>
              <span className="sr-only">Loading your lists...</span>
            </div>
          ) : !listsError && lists.length === 0 ? (
            /* Friendly empty state when the user has no lists yet */
            <section className="flex flex-col items-start py-12 sm:py-20">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#2255D6]"
                aria-hidden="true"
              >
                <Check className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#14181F]">
                No lists yet
              </h1>
              <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#5A6472]">
                Create a list to organize your tasks. Everything is saved privately to your
                account and synced across every device.
              </p>
              <button
                type="button"
                onClick={() => setCreateDialogOpen(true)}
                className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create your first list
              </button>
            </section>
          ) : listNotFound ? (
            <section className="flex flex-col items-start py-12 sm:py-20">
              <h1 className="text-2xl font-semibold tracking-tight text-[#14181F]">
                List not found
              </h1>
              <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#5A6472]">
                This list does not exist or may have been deleted. You can only view lists
                that belong to your account.
              </p>
              <Link
                to="/"
                className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#2255D6] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
              >
                Go to your lists
              </Link>
            </section>
          ) : activeList ? (
            <>
              <ListHeader
                list={activeList}
                openCount={openCount}
                doneCount={doneCount}
                onRename={handleRenameList}
                onRequestDelete={() => {
                  setDeleteError(null);
                  setDeleteDialogOpen(true);
                }}
              />

              {/* Add item form */}
              <form
                onSubmit={handleAddItem}
                noValidate
                className="mt-6"
              >
                <label htmlFor="add-item-input" className="sr-only">
                  Add an item to {activeList.name}
                </label>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    ref={addItemInputRef}
                    id="add-item-input"
                    type="text"
                    value={newItemText}
                    maxLength={LIMITS.ITEM_TEXT_MAX}
                    disabled={addingItem}
                    onChange={(e) => {
                      setNewItemText(e.target.value);
                      if (newItemError) setNewItemError(null);
                    }}
                    placeholder="Add a task..."
                    aria-invalid={Boolean(newItemError)}
                    aria-describedby={newItemError ? 'add-item-error' : undefined}
                    className={`min-h-[44px] min-w-0 flex-1 rounded-lg border bg-white px-4 py-2.5 text-[15px] text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
                      newItemError
                        ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                        : 'border-[#D4D9E1] hover:border-[#B5BECB]'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={addingItem}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap"
                  >
                    {addingItem ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {addingItem ? 'Adding...' : 'Add item'}
                  </button>
                </div>
                {newItemError && (
                  <p id="add-item-error" role="alert" className="mt-2 text-sm text-[#B42318]">
                    {newItemError}
                  </p>
                )}
              </form>

              {(actionError || itemsError) && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-4 py-3 text-sm text-[#9B1C1C]"
                >
                  {actionError || itemsError}
                </div>
              )}

              {/* Items area */}
              <div className="mt-8">
                {itemsLoading ? (
                  <div className="space-y-2" role="status" aria-live="polite">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="h-12 w-full animate-pulse rounded-lg bg-[#F6F7F9]"
                      />
                    ))}
                    <span className="sr-only">Loading items...</span>
                  </div>
                ) : items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D9E1] bg-[#FAFBFD] px-6 py-12 text-center">
                    <p className="text-[15px] font-medium text-[#14181F]">
                      This list has no items yet
                    </p>
                    <p className="mt-1 text-sm text-[#5A6472]">
                      Type your first task above and press Enter or click Add item.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {openItems.length > 0 && (
                      <section aria-label="Open items">
                        <ul className="border-t border-[#EEF0F3]">
                          {openItems.map((item) => (
                            <ItemRow
                              key={item.id}
                              item={item}
                              onToggleDone={handleToggleItem}
                              onUpdateText={handleUpdateItemText}
                              onDelete={handleDeleteItem}
                            />
                          ))}
                        </ul>
                      </section>
                    )}

                    {doneItems.length > 0 && (
                      <section aria-label="Completed items">
                        <h2 className="mb-2 px-3 text-xs font-medium text-[#5A6472] tabular-nums">
                          Completed ({doneItems.length})
                        </h2>
                        <ul className="border-t border-[#EEF0F3]">
                          {doneItems.map((item) => (
                            <ItemRow
                              key={item.id}
                              item={item}
                              onToggleDone={handleToggleItem}
                              onUpdateText={handleUpdateItemText}
                              onDelete={handleDeleteItem}
                            />
                          ))}
                        </ul>
                      </section>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </main>

      <CreateListDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onCreate={handleCreateList}
      />

      {activeList && (
        <ConfirmDeleteDialog
          open={deleteDialogOpen}
          listName={activeList.name}
          itemCount={items.length}
          deleting={deletingList}
          error={deleteError}
          onCancel={() => {
            if (!deletingList) {
              setDeleteDialogOpen(false);
              setDeleteError(null);
            }
          }}
          onConfirm={handleConfirmDeleteList}
        />
      )}
    </div>
  );
}
