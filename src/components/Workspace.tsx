import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Check, Eye, Loader2, Mail, Menu, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  acceptInvitation,
  declineInvitation,
  leaveSharedList,
  removeMemberFromList,
  revokeInvitation,
  sendInvitation,
  subscribeToIncomingInvitations,
  subscribeToListMembers,
  subscribeToMemberships,
  subscribeToSentInvitations,
  subscribeToSharedList,
  updateMemberRole,
} from '../services/sharingService';
import {
  backfillLegacyListOwner,
  batchUpdateItemOrders,
  createItem,
  createList,
  deleteItem,
  deleteListWithItems,
  fetchOpenItemCount,
  renameList,
  subscribeToItems,
  subscribeToLists,
  toggleItemDone,
  updateItemDetails,
} from '../services/todoService';
import { fetchUserProfile, markTutorialSeen } from '../services/userService';
import type {
  Invitation,
  ListMember,
  MemberRole,
  MembershipPointer,
  Priority,
  TodoItem,
  TodoList,
} from '../types';
import { getAuthErrorMessage, getFriendlyDataError } from '../utils/authErrors';
import { resolveUserIdentity } from '../utils/userIdentity';
import {
  computeKeyboardMoveUpdates,
  computeMoveUpdates,
  countOpenItems,
  getNextSortOrderForGroup,
  LIMITS,
  normalizeEmail,
  partitionTodoItems,
  PRIORITY_ORDER,
  sortTodoLists,
  validateItemText,
} from '../utils/todoRules';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { ConfirmLeaveDialog } from './ConfirmLeaveDialog';
import { CreateListDialog } from './CreateListDialog';
import { InvitationsView } from './InvitationsView';
import { ItemDragPreview, ItemRow } from './ItemRow';
import { ListHeader } from './ListHeader';
import { PrioritySelect } from './PriorityBadge';
import { PriorityGroup } from './PriorityGroup';
import { ShareDialog } from './ShareDialog';
import { Sidebar } from './Sidebar';
import { WelcomeBanner } from './WelcomeBanner';

function parseGroupPriority(id: string | number): Priority | null {
  if (typeof id !== 'string' || !id.startsWith('group:')) {
    return null;
  }
  const value = id.slice('group:'.length);
  if (value === 'urgent' || value === 'high' || value === 'medium' || value === 'low') {
    return value;
  }
  return null;
}

function findItemInGroups(
  groups: Record<Priority, TodoItem[]>,
  itemId: string
): { priority: Priority; index: number; item: TodoItem } | null {
  for (const priority of PRIORITY_ORDER) {
    const index = groups[priority].findIndex((entry) => entry.id === itemId);
    if (index !== -1) {
      return { priority, index, item: groups[priority][index] };
    }
  }
  return null;
}

const priorityCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCorners(args);
};

interface WorkspaceProps {
  mode?: 'lists' | 'invitations';
}

export function Workspace({ mode = 'lists' }: WorkspaceProps) {
  const { user, requestEmailUpdate, logOut } = useAuth();
  const { listId } = useParams<{ listId?: string }>();
  const navigate = useNavigate();

  const uid = user?.uid ?? '';
  const identity = useMemo(() => resolveUserIdentity(user), [user]);
  const userName = identity.displayName;
  const userEmail = identity.email;
  const userPhotoUrl = identity.photoURL;
  const userInitials = identity.initials;
  const hasEmail = identity.hasEmail;
  const normalizedUserEmail = normalizeEmail(userEmail);
  const invitationsActive = mode === 'invitations';

  const [ownedLists, setOwnedLists] = useState<TodoList[]>([]);
  const [ownedLoading, setOwnedLoading] = useState(true);
  const [listsError, setListsError] = useState<string | null>(null);

  const [membershipPointers, setMembershipPointers] = useState<MembershipPointer[]>([]);
  const [membershipsReady, setMembershipsReady] = useState(false);
  const [sharedListsMap, setSharedListsMap] = useState<Record<string, TodoList>>({});
  const [resolvedPointerIds, setResolvedPointerIds] = useState<Record<string, boolean>>({});
  const backfilledListIdsRef = useRef<Set<string>>(new Set());

  const [incomingInvites, setIncomingInvites] = useState<Invitation[]>([]);
  const [incomingLoading, setIncomingLoading] = useState(true);
  const [incomingError, setIncomingError] = useState<string | null>(null);

  const [sentInvites, setSentInvites] = useState<Invitation[]>([]);
  const [listMembers, setListMembers] = useState<ListMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const [items, setItems] = useState<TodoItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const [openCounts, setOpenCounts] = useState<Record<string, number | undefined>>({});
  const fetchedCountIdsRef = useRef<Set<string>>(new Set());

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingList, setDeletingList] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [leavingList, setLeavingList] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  const [newItemText, setNewItemText] = useState('');
  const [newItemPriority, setNewItemPriority] = useState<Priority>('medium');
  const [newItemError, setNewItemError] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Welcome tutorial state (persisted on users/{uid} in Firestore)
  const [tutorialSeen, setTutorialSeen] = useState<boolean | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialReplay, setTutorialReplay] = useState(false);
  const tutorialInitializedForRef = useRef<string | null>(null);

  // Drag-and-drop preview state
  const [activeDragItem, setActiveDragItem] = useState<TodoItem | null>(null);
  const [dragGroups, setDragGroups] = useState<Record<Priority, TodoItem[]> | null>(null);
  const dragBaseGroupsRef = useRef<Record<Priority, TodoItem[]> | null>(null);

  const addItemInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 120, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // 1. Subscribe to owned lists
  useEffect(() => {
    if (!uid) return;
    setOwnedLoading(true);
    setListsError(null);
    fetchedCountIdsRef.current.clear();
    backfilledListIdsRef.current.clear();

    const unsubscribe = subscribeToLists(
      uid,
      userEmail,
      (nextLists) => {
        setOwnedLists(nextLists);
        setOwnedLoading(false);
      },
      (err) => {
        setListsError(
          getFriendlyDataError(err, 'Unable to load your lists. Please refresh and try again.')
        );
        setOwnedLoading(false);
      }
    );

    return unsubscribe;
  }, [uid, userEmail]);

  // 2. Automatically backfill ownerId & ownerEmail on legacy lists created before sharing
  useEffect(() => {
    if (!uid || ownedLists.length === 0) return;
    for (const entry of ownedLists) {
      if (!entry.hasExplicitOwner && !backfilledListIdsRef.current.has(entry.id)) {
        backfilledListIdsRef.current.add(entry.id);
        void backfillLegacyListOwner(uid, entry.id, userEmail).catch(() => {
          backfilledListIdsRef.current.delete(entry.id);
        });
      }
    }
  }, [uid, ownedLists, userEmail]);

  // 2b. Load user's tutorialSeen profile flag once owned lists resolve
  useEffect(() => {
    if (!uid || ownedLoading || tutorialInitializedForRef.current === uid) return;
    tutorialInitializedForRef.current = uid;
    let cancelled = false;

    void fetchUserProfile(uid)
      .then((profile) => {
        if (cancelled) return;
        if (profile?.tutorialSeen) {
          setTutorialSeen(true);
          setTutorialOpen(false);
          return;
        }
        // Existing users who already have lists are not interrupted; mark seen automatically.
        if (!profile && ownedLists.length > 0) {
          setTutorialSeen(true);
          setTutorialOpen(false);
          void markTutorialSeen(uid).catch(() => {
            // Non-blocking safeguard; lists remain fully accessible.
          });
          return;
        }
        setTutorialSeen(false);
        setTutorialReplay(false);
        setTutorialOpen(true);
      })
      .catch(() => {
        if (!cancelled) {
          // Never block access to lists if the profile read fails transiently.
          setTutorialSeen(true);
          setTutorialOpen(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [uid, ownedLoading, ownedLists.length]);

  // 3. Subscribe to shared list membership pointers
  useEffect(() => {
    if (!uid) return;
    setMembershipsReady(false);
    setSharedListsMap({});
    setResolvedPointerIds({});

    const unsubscribe = subscribeToMemberships(
      uid,
      (pointers) => {
        setMembershipPointers(pointers);
        setMembershipsReady(true);
        const validIds = new Set(pointers.map((p) => p.listId));
        setSharedListsMap((prev) => {
          const next: Record<string, TodoList> = {};
          for (const [key, val] of Object.entries(prev)) {
            if (validIds.has(key)) next[key] = val;
          }
          return next;
        });
        setResolvedPointerIds((prev) => {
          const next: Record<string, boolean> = {};
          for (const [key, val] of Object.entries(prev)) {
            if (validIds.has(key)) next[key] = val;
          }
          return next;
        });
      },
      () => {
        setMembershipPointers([]);
        setMembershipsReady(true);
      }
    );

    return unsubscribe;
  }, [uid]);

  // 4. Subscribe live to each shared list document + role
  const pointersKey = useMemo(
    () => membershipPointers.map((p) => `${p.ownerId}:${p.listId}`).join('|'),
    [membershipPointers]
  );

  useEffect(() => {
    if (!uid || membershipPointers.length === 0) return;

    const unsubs = membershipPointers.map((pointer) =>
      subscribeToSharedList(
        pointer,
        uid,
        (sharedList) => {
          setSharedListsMap((prev) => ({ ...prev, [pointer.listId]: sharedList }));
          setResolvedPointerIds((prev) => ({ ...prev, [pointer.listId]: true }));
        },
        (lostListId) => {
          setSharedListsMap((prev) => {
            if (!(lostListId in prev)) return prev;
            const next = { ...prev };
            delete next[lostListId];
            return next;
          });
          setResolvedPointerIds((prev) => ({ ...prev, [lostListId]: true }));
          fetchedCountIdsRef.current.delete(lostListId);
        }
      )
    );

    return () => {
      for (const unsub of unsubs) unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, pointersKey]);

  // 5. Subscribe to incoming pending invitations for the signed-in email
  useEffect(() => {
    if (!uid || !normalizedUserEmail) {
      setIncomingInvites([]);
      setIncomingLoading(false);
      return;
    }

    setIncomingLoading(true);
    setIncomingError(null);
    const unsubscribe = subscribeToIncomingInvitations(
      normalizedUserEmail,
      (invites) => {
        setIncomingInvites(invites);
        setIncomingLoading(false);
      },
      (err) => {
        setIncomingError(
          getFriendlyDataError(err, 'Unable to load invitations right now. Please try again.')
        );
        setIncomingLoading(false);
      }
    );

    return unsubscribe;
  }, [uid, normalizedUserEmail]);

  // 6. Subscribe to sent invitations created by this owner
  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeToSentInvitations(
      uid,
      (invites) => setSentInvites(invites),
      () => setSentInvites([])
    );
    return unsubscribe;
  }, [uid]);

  const sharedLists = useMemo(
    () => sortTodoLists(Object.values(sharedListsMap)),
    [sharedListsMap]
  );

  const allLists = useMemo(
    () => [...ownedLists, ...sharedLists],
    [ownedLists, sharedLists]
  );

  const sharedResolving =
    !membershipsReady ||
    membershipPointers.some((pointer) => !resolvedPointerIds[pointer.listId]);
  const listsLoading = ownedLoading || sharedResolving;

  const activeList = useMemo(() => {
    if (invitationsActive || !listId) return null;
    return allLists.find((entry) => entry.id === listId) ?? null;
  }, [allLists, listId, invitationsActive]);

  const isOwner = activeList?.myRole === 'owner';
  const canEditItems =
    activeList?.myRole === 'owner' || activeList?.myRole === 'editor';

  // Redirect bare "/" to first available list (or stay on empty state / show invites banner)
  useEffect(() => {
    if (invitationsActive || listsLoading || listId) return;
    if (allLists.length > 0) {
      navigate(`/lists/${allLists[0].id}`, { replace: true });
    }
  }, [invitationsActive, listsLoading, listId, allLists, navigate]);

  // Close share/delete/leave dialogs cleanly when switching lists or losing access
  useEffect(() => {
    setShareDialogOpen(false);
    setDeleteDialogOpen(false);
    setLeaveDialogOpen(false);
  }, [activeList?.id, activeList?.myRole]);

  // 7. Subscribe to members of the active list when owner (so Share dialog + header count stay live)
  useEffect(() => {
    if (!activeList || activeList.myRole !== 'owner') {
      setListMembers([]);
      setMembersLoading(false);
      return;
    }

    setMembersLoading(true);
    const unsubscribe = subscribeToListMembers(
      activeList.ownerId,
      activeList.id,
      (members) => {
        setListMembers(members);
        setMembersLoading(false);
      },
      () => {
        setListMembers([]);
        setMembersLoading(false);
      }
    );

    return unsubscribe;
  }, [activeList?.id, activeList?.ownerId, activeList?.myRole]);

  const activePendingInvites = useMemo(() => {
    if (!activeList || activeList.myRole !== 'owner') return [];
    return sentInvites.filter(
      (inv) => inv.listId === activeList.id && inv.status === 'pending'
    );
  }, [sentInvites, activeList]);

  // 8. Subscribe to items for the active list (always using activeList.ownerId!)
  useEffect(() => {
    setActionError(null);
    setNewItemError(null);
    setNewItemText('');
    setNewItemPriority('medium');
    setActiveDragItem(null);
    setDragGroups(null);
    dragBaseGroupsRef.current = null;

    if (!uid || !activeList) {
      setItems([]);
      setItemsLoading(false);
      setItemsError(null);
      return;
    }

    setItemsLoading(true);
    setItemsError(null);

    const unsubscribe = subscribeToItems(
      activeList.ownerId,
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
        setItems([]);
        setItemsError(
          getFriendlyDataError(err, 'Unable to load items for this list. Please try again.')
        );
        setItemsLoading(false);
      }
    );

    return unsubscribe;
  }, [uid, activeList?.id, activeList?.ownerId]);

  // 9. Fetch accurate open counts for inactive owned AND shared lists
  useEffect(() => {
    if (!uid || allLists.length === 0) return;
    let cancelled = false;

    const missing = allLists.filter(
      (entry) => entry.id !== activeList?.id && !fetchedCountIdsRef.current.has(entry.id)
    );
    if (missing.length === 0) return;

    for (const entry of missing) {
      fetchedCountIdsRef.current.add(entry.id);
      void fetchOpenItemCount(entry.ownerId, entry.id)
        .then((count) => {
          if (!cancelled) {
            setOpenCounts((prev) => ({ ...prev, [entry.id]: count }));
          }
        })
        .catch(() => {
          fetchedCountIdsRef.current.delete(entry.id);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [uid, allLists, activeList?.id]);

  const { openItems, doneItems, openGroups } = useMemo(
    () => partitionTodoItems(items),
    [items]
  );
  const displayedGroups = dragGroups ?? openGroups;
  const openCount = openItems.length;
  const doneCount = doneItems.length;

  const handleCreateList = useCallback(
    async (name: string) => {
      if (!uid) return;
      try {
        const createdId = await createList(uid, userEmail, name);
        setOpenCounts((prev) => ({ ...prev, [createdId]: 0 }));
        fetchedCountIdsRef.current.add(createdId);
        navigate(`/lists/${createdId}`);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not create your list. Please try again.')
        );
      }
    },
    [uid, userEmail, navigate]
  );

  const handleRenameList = useCallback(
    async (nextName: string) => {
      if (!uid || !activeList || activeList.myRole !== 'owner') return;
      try {
        await renameList(activeList.ownerId, userEmail, activeList, nextName);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not rename this list. Please try again.')
        );
      }
    },
    [uid, activeList, userEmail]
  );

  const handleConfirmDeleteList = useCallback(async () => {
    if (!uid || !activeList || activeList.myRole !== 'owner') return;
    setDeletingList(true);
    setDeleteError(null);
    const deletingId = activeList.id;
    const remaining = allLists.filter((entry) => entry.id !== deletingId);

    try {
      await deleteListWithItems(activeList.ownerId, deletingId);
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
  }, [uid, activeList, allLists, navigate]);

  const handleConfirmLeaveList = useCallback(async () => {
    if (!uid || !activeList || activeList.myRole === 'owner') return;
    setLeavingList(true);
    setLeaveError(null);
    const leavingId = activeList.id;
    const remaining = allLists.filter((entry) => entry.id !== leavingId);

    try {
      await leaveSharedList(activeList.ownerId, leavingId, uid);
      setLeaveDialogOpen(false);
      setSharedListsMap((prev) => {
        const next = { ...prev };
        delete next[leavingId];
        return next;
      });
      fetchedCountIdsRef.current.delete(leavingId);
      if (remaining.length > 0) {
        navigate(`/lists/${remaining[0].id}`, { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setLeaveError(
        getFriendlyDataError(err, 'Could not leave this list. Please try again.')
      );
    } finally {
      setLeavingList(false);
    }
  }, [uid, activeList, allLists, navigate]);

  const handleSendInvite = useCallback(
    async (email: string, role: MemberRole) => {
      if (!uid || !activeList || activeList.myRole !== 'owner') return;
      try {
        await sendInvitation({
          list: activeList,
          ownerUid: uid,
          ownerEmail: userEmail,
          ownerName: userName,
          inviteeEmailRaw: email,
          role,
          existingMembers: listMembers,
        });
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, err instanceof Error ? err.message : 'Could not send invite.')
        );
      }
    },
    [uid, activeList, userEmail, userName, listMembers]
  );

  const handleChangeMemberRole = useCallback(
    async (memberUid: string, nextRole: MemberRole) => {
      if (!activeList || activeList.myRole !== 'owner') return;
      try {
        await updateMemberRole(activeList.ownerId, activeList.id, memberUid, nextRole);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not update this member role. Please try again.')
        );
      }
    },
    [activeList]
  );

  const handleRemoveMember = useCallback(
    async (member: ListMember) => {
      if (!activeList || activeList.myRole !== 'owner') return;
      try {
        await removeMemberFromList(activeList.ownerId, activeList.id, member.uid);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not remove this member. Please try again.')
        );
      }
    },
    [activeList]
  );

  const handleRevokeInvite = useCallback(async (invite: Invitation) => {
    try {
      await revokeInvitation(invite.id);
    } catch (err) {
      throw new Error(
        getFriendlyDataError(err, 'Could not revoke this invitation. Please try again.')
      );
    }
  }, []);

  const handleAcceptInvite = useCallback(
    async (invitation: Invitation) => {
      if (!uid) return;
      try {
        await acceptInvitation(invitation, {
          uid,
          email: userEmail,
          displayName: userName,
        });
        navigate(`/lists/${invitation.listId}`);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(
            err,
            'Could not accept this invitation. It may have been revoked or already used.'
          )
        );
      }
    },
    [uid, userEmail, userName, navigate]
  );

  const handleDeclineInvite = useCallback(
    async (invitation: Invitation) => {
      if (!uid) return;
      try {
        await declineInvitation(invitation, uid);
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not decline this invitation. Please try again.')
        );
      }
    },
    [uid]
  );

  const handleRequestEmailUpdate = useCallback(
    async (nextEmail: string) => {
      try {
        await requestEmailUpdate(nextEmail);
      } catch (err) {
        throw new Error(getAuthErrorMessage(err, 'email-update'));
      }
    },
    [requestEmailUpdate]
  );

  const handleAddItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!uid || !activeList || !canEditItems || addingItem) return;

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
      const nextSortOrder = getNextSortOrderForGroup(openGroups[newItemPriority]);
      await createItem(
        activeList.ownerId,
        activeList.id,
        check.value,
        newItemPriority,
        nextSortOrder
      );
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
      if (!uid || !activeList || !canEditItems) return;
      setActionError(null);
      try {
        await toggleItemDone(activeList.ownerId, activeList.id, item, !item.done);
      } catch (err) {
        setActionError(
          getFriendlyDataError(err, 'Could not update this item. Please try again.')
        );
      }
    },
    [uid, activeList, canEditItems]
  );

  const handleUpdateItemDetails = useCallback(
    async (item: TodoItem, nextText: string, nextPriority: Priority) => {
      if (!uid || !activeList || !canEditItems) return;
      setActionError(null);
      try {
        const nextSortOrder =
          nextPriority !== item.priority
            ? getNextSortOrderForGroup(openGroups[nextPriority])
            : item.sortOrder;
        await updateItemDetails(
          activeList.ownerId,
          activeList.id,
          item,
          nextText,
          nextPriority,
          nextSortOrder
        );
      } catch (err) {
        throw new Error(
          getFriendlyDataError(err, 'Could not save your changes. Please try again.')
        );
      }
    },
    [uid, activeList, canEditItems, openGroups]
  );

  const handleChangePriority = useCallback(
    async (item: TodoItem, nextPriority: Priority) => {
      if (!uid || !activeList || !canEditItems || item.done) return;
      setActionError(null);

      const targetIndex = openGroups[nextPriority].length;
      const { updates } = computeMoveUpdates(openGroups, item.id, nextPriority, targetIndex);
      if (updates.length === 0) return;

      try {
        await batchUpdateItemOrders(activeList.ownerId, activeList.id, updates);
      } catch (err) {
        setActionError(
          getFriendlyDataError(err, 'Could not change this item priority. Please try again.')
        );
      }
    },
    [uid, activeList, canEditItems, openGroups]
  );

  const handleMoveItem = useCallback(
    async (item: TodoItem, direction: 'up' | 'down') => {
      if (!uid || !activeList || !canEditItems || item.done) return;
      setActionError(null);

      const { updates } = computeKeyboardMoveUpdates(openGroups, item.id, direction);
      if (updates.length === 0) return;

      try {
        await batchUpdateItemOrders(activeList.ownerId, activeList.id, updates);
      } catch (err) {
        setActionError(
          getFriendlyDataError(err, 'Could not reorder this item. Please try again.')
        );
      }
    },
    [uid, activeList, canEditItems, openGroups]
  );

  const handleDeleteItem = useCallback(
    async (item: TodoItem) => {
      if (!uid || !activeList || !canEditItems) return;
      setActionError(null);
      try {
        await deleteItem(activeList.ownerId, activeList.id, item.id);
      } catch (err) {
        setActionError(
          getFriendlyDataError(err, 'Could not delete this item. Please try again.')
        );
      }
    },
    [uid, activeList, canEditItems]
  );

  const handleDragStart = (event: DragStartEvent) => {
    if (!canEditItems) return;
    const activeId = String(event.active.id);
    const found = findItemInGroups(openGroups, activeId);
    if (!found) return;

    dragBaseGroupsRef.current = openGroups;
    setActiveDragItem(found.item);
    setDragGroups(openGroups);
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!canEditItems) return;
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    setDragGroups((current) => {
      const source = current ?? openGroups;
      const activeLoc = findItemInGroups(source, activeId);
      if (!activeLoc) return current;

      const overGroupPriority = parseGroupPriority(overId);
      if (overGroupPriority) {
        if (activeLoc.priority === overGroupPriority) {
          return current;
        }
        const targetIndex = source[overGroupPriority].length;
        return computeMoveUpdates(source, activeId, overGroupPriority, targetIndex).nextGroups;
      }

      const overLoc = findItemInGroups(source, overId);
      if (!overLoc) return current;

      if (activeLoc.priority === overLoc.priority && activeLoc.index === overLoc.index) {
        return current;
      }

      return computeMoveUpdates(source, activeId, overLoc.priority, overLoc.index).nextGroups;
    });
  };

  const handleDragCancel = () => {
    setActiveDragItem(null);
    setDragGroups(null);
    dragBaseGroupsRef.current = null;
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    const baseGroups = dragBaseGroupsRef.current ?? openGroups;
    const previewGroups = dragGroups;

    setActiveDragItem(null);
    dragBaseGroupsRef.current = null;

    if (!uid || !activeList || !canEditItems || !over) {
      setDragGroups(null);
      return;
    }

    const activeId = String(active.id);
    const finalLoc = previewGroups ? findItemInGroups(previewGroups, activeId) : null;

    let targetPriority: Priority | null = null;
    let targetIndex = 0;

    if (finalLoc) {
      targetPriority = finalLoc.priority;
      targetIndex = finalLoc.index;
    } else {
      const overId = String(over.id);
      const groupPriority = parseGroupPriority(overId);
      if (groupPriority) {
        targetPriority = groupPriority;
        targetIndex = baseGroups[groupPriority].length;
      } else {
        const overLoc = findItemInGroups(baseGroups, overId);
        if (overLoc) {
          targetPriority = overLoc.priority;
          targetIndex = overLoc.index;
        }
      }
    }

    if (!targetPriority) {
      setDragGroups(null);
      return;
    }

    const { updates } = computeMoveUpdates(baseGroups, activeId, targetPriority, targetIndex);
    if (updates.length === 0) {
      setDragGroups(null);
      return;
    }

    setActionError(null);
    try {
      await batchUpdateItemOrders(activeList.ownerId, activeList.id, updates);
    } catch (err) {
      setActionError(
        getFriendlyDataError(err, 'Could not save the new item order. Please try again.')
      );
    } finally {
      setDragGroups(null);
    }
  };

  const handleDismissTutorial = useCallback(() => {
    setTutorialOpen(false);
    setTutorialReplay(false);
    if (uid && tutorialSeen !== true) {
      setTutorialSeen(true);
      void markTutorialSeen(uid).catch(() => {
        // Keep dismissed in UI even if network hiccups momentarily.
      });
    }
  }, [uid, tutorialSeen]);

  const handleTutorialCreateList = useCallback(() => {
    handleDismissTutorial();
    setCreateDialogOpen(true);
  }, [handleDismissTutorial]);

  const handleOpenHelp = useCallback(() => {
    setTutorialReplay(true);
    setTutorialOpen(true);
  }, []);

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

  const listNotFound =
    !invitationsActive && !listsLoading && !listsError && Boolean(listId) && !activeList;

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      {/* Compact mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E4E7EC] bg-white px-4 md:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open lists menu"
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#14181F] transition-colors hover:bg-[#F1F3F5]"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          {incomingInvites.length > 0 && (
            <span
              className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#2255D6]"
              aria-hidden="true"
            />
          )}
        </button>

        <span className="truncate font-display text-[15px] font-semibold text-[#14181F]">
          {invitationsActive
            ? 'Invitations'
            : activeList
              ? activeList.name
              : 'NEXORA Marklist'}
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
        ownedLists={ownedLists}
        sharedLists={sharedLists}
        listsLoading={listsLoading}
        activeListId={activeList?.id ?? null}
        invitationsActive={invitationsActive}
        pendingInviteCount={incomingInvites.length}
        openCounts={openCounts}
        userName={userName}
        userEmail={userEmail}
        userPhotoUrl={userPhotoUrl}
        userInitials={userInitials}
        mobileOpen={mobileMenuOpen}
        loggingOut={loggingOut}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenCreate={() => setCreateDialogOpen(true)}
        onOpenHelp={handleOpenHelp}
        onLogOut={handleLogOut}
      />

      {/* Main content area */}
      <main className="min-w-0 flex-1 bg-white">
        <div className="mx-auto w-full max-w-[820px] px-5 py-8 sm:px-8 sm:py-12">
          {/* Welcome / How it works tutorial banner */}
          <WelcomeBanner
            open={tutorialOpen}
            isReplay={tutorialReplay}
            escapeEnabled={
              !createDialogOpen && !shareDialogOpen && !deleteDialogOpen && !leaveDialogOpen
            }
            onCreateFirstList={handleTutorialCreateList}
            onDismiss={handleDismissTutorial}
          />

          {/* Pending invitations quick banner when browsing lists */}
          {!invitationsActive && incomingInvites.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C7D7FE] bg-[#EEF2FC]/70 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5 text-sm text-[#1B44B0]">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  You have{' '}
                  <strong>
                    {incomingInvites.length} pending{' '}
                    {incomingInvites.length === 1 ? 'invitation' : 'invitations'}
                  </strong>
                  .
                </span>
              </div>
              <Link
                to="/invitations"
                className="inline-flex min-h-[34px] items-center justify-center rounded-lg bg-[#2255D6] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
              >
                View invitations
              </Link>
            </div>
          )}

          {invitationsActive ? (
            <InvitationsView
              invitations={incomingInvites}
              loading={incomingLoading}
              error={incomingError}
              hasEmail={hasEmail}
              onRequestEmailUpdate={handleRequestEmailUpdate}
              onAccept={handleAcceptInvite}
              onDecline={handleDeclineInvite}
            />
          ) : (
            <>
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
              ) : listNotFound ? (
                <section className="flex flex-col items-start py-12 sm:py-20">
                  <h1 className="text-2xl font-semibold tracking-tight text-[#14181F]">
                    List not found
                  </h1>
                  <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#5A6472]">
                    This list does not exist, was deleted, or you no longer have access to it.
                  </p>
                  <Link
                    to="/"
                    className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#2255D6] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
                  >
                    Go to your lists
                  </Link>
                </section>
              ) : !listsError && allLists.length === 0 ? (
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
                    account unless you share it.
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
              ) : activeList ? (
                <>
                  <ListHeader
                    list={activeList}
                    openCount={openCount}
                    doneCount={doneCount}
                    memberCount={isOwner ? listMembers.length : 0}
                    onRename={handleRenameList}
                    onRequestShare={() => setShareDialogOpen(true)}
                    onRequestDelete={() => {
                      setDeleteError(null);
                      setDeleteDialogOpen(true);
                    }}
                    onRequestLeave={() => {
                      setLeaveError(null);
                      setLeaveDialogOpen(true);
                    }}
                  />

                  {/* Add item form (Owner & Editor) OR view-only notice (Viewer) */}
                  {canEditItems ? (
                    <form onSubmit={handleAddItem} noValidate className="mt-6">
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <label htmlFor="add-item-input" className="sr-only">
                          Add an item to {activeList.name}
                        </label>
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
                        <div className="flex items-center gap-2 shrink-0">
                          <label htmlFor="add-item-priority" className="sr-only">
                            Priority
                          </label>
                          <PrioritySelect
                            id="add-item-priority"
                            value={newItemPriority}
                            ariaLabel="New item priority"
                            disabled={addingItem}
                            onChange={setNewItemPriority}
                          />
                          <button
                            type="submit"
                            disabled={addingItem}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap sm:flex-initial"
                          >
                            {addingItem ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            )}
                            {addingItem ? 'Adding...' : 'Add item'}
                          </button>
                        </div>
                      </div>
                      {newItemError && (
                        <p id="add-item-error" role="alert" className="mt-2 text-sm text-[#B42318]">
                          {newItemError}
                        </p>
                      )}
                    </form>
                  ) : (
                    <div
                      role="status"
                      className="mt-6 flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm text-[#475569]"
                    >
                      <Eye className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                      <span>
                        You have view-only access to this list. You cannot add, edit, reorder, or
                        delete items.
                      </span>
                    </div>
                  )}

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
                          {canEditItems
                            ? 'Type your first task above, choose a priority, and press Enter or click Add item.'
                            : 'Tasks added by the list owner or editors will appear here automatically.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-8">
                        {openItems.length > 0 &&
                          (canEditItems ? (
                            <DndContext
                              sensors={sensors}
                              collisionDetection={priorityCollisionDetection}
                              onDragStart={handleDragStart}
                              onDragOver={handleDragOver}
                              onDragEnd={(event) => void handleDragEnd(event)}
                              onDragCancel={handleDragCancel}
                            >
                              <div
                                className="space-y-6"
                                aria-label="Open items grouped by priority"
                              >
                                {PRIORITY_ORDER.map((priority) => (
                                  <PriorityGroup
                                    key={priority}
                                    priority={priority}
                                    items={displayedGroups[priority]}
                                    isAnyDragging={activeDragItem !== null}
                                    onToggleDone={handleToggleItem}
                                    onUpdateDetails={handleUpdateItemDetails}
                                    onChangePriority={handleChangePriority}
                                    onMove={handleMoveItem}
                                    onDelete={handleDeleteItem}
                                  />
                                ))}
                              </div>

                              <DragOverlay>
                                {activeDragItem ? (
                                  <ItemDragPreview item={activeDragItem} />
                                ) : null}
                              </DragOverlay>
                            </DndContext>
                          ) : (
                            <div
                              className="space-y-6"
                              aria-label="Open items grouped by priority"
                            >
                              {PRIORITY_ORDER.map((priority) => (
                                <PriorityGroup
                                  key={priority}
                                  priority={priority}
                                  items={openGroups[priority]}
                                  isAnyDragging={false}
                                  readOnly
                                  onToggleDone={handleToggleItem}
                                  onUpdateDetails={handleUpdateItemDetails}
                                  onChangePriority={handleChangePriority}
                                  onMove={handleMoveItem}
                                  onDelete={handleDeleteItem}
                                />
                              ))}
                            </div>
                          ))}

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
                                  readOnly={!canEditItems}
                                  onToggleDone={handleToggleItem}
                                  onUpdateDetails={handleUpdateItemDetails}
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
            </>
          )}
        </div>
      </main>

      <CreateListDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onCreate={handleCreateList}
      />

      {activeList && isOwner && (
        <ShareDialog
          open={shareDialogOpen}
          list={activeList}
          ownerEmail={userEmail}
          ownerName={userName}
          members={listMembers}
          membersLoading={membersLoading}
          pendingInvites={activePendingInvites}
          onClose={() => setShareDialogOpen(false)}
          onSendInvite={handleSendInvite}
          onChangeMemberRole={handleChangeMemberRole}
          onRemoveMember={handleRemoveMember}
          onRevokeInvite={handleRevokeInvite}
        />
      )}

      {activeList && isOwner && (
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

      {activeList && !isOwner && (
        <ConfirmLeaveDialog
          open={leaveDialogOpen}
          listName={activeList.name}
          leaving={leavingList}
          error={leaveError}
          onCancel={() => {
            if (!leavingList) {
              setLeaveDialogOpen(false);
              setLeaveError(null);
            }
          }}
          onConfirm={handleConfirmLeaveList}
        />
      )}
    </div>
  );
}
