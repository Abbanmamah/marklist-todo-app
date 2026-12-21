import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Invitation,
  InvitationStatus,
  ListMember,
  MemberRole,
  MembershipPointer,
  TodoList,
} from '../types';
import {
  buildInvitationId,
  normalizeEmail,
  sanitizeDisplayName,
  validateInviteEmail,
} from '../utils/todoRules';
import { backfillLegacyListOwner } from './todoService';

const MAX_MEMBERS_QUERY = 100;
const MAX_INVITES_QUERY = 200;

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  return Date.now();
}

function parseMemberRole(value: unknown): MemberRole {
  return value === 'editor' ? 'editor' : 'viewer';
}

function parseInvitationStatus(value: unknown): InvitationStatus {
  if (
    value === 'accepted' ||
    value === 'declined' ||
    value === 'revoked' ||
    value === 'pending'
  ) {
    return value;
  }
  return 'pending';
}

function mapInvitationDoc(id: string, data: Record<string, unknown>): Invitation {
  return {
    id,
    listId: typeof data.listId === 'string' ? data.listId : '',
    listName: typeof data.listName === 'string' ? data.listName : '',
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    ownerEmail: typeof data.ownerEmail === 'string' ? normalizeEmail(data.ownerEmail) : '',
    ownerName: typeof data.ownerName === 'string' ? data.ownerName : '',
    inviteeEmail:
      typeof data.inviteeEmail === 'string' ? normalizeEmail(data.inviteeEmail) : '',
    role: parseMemberRole(data.role),
    status: parseInvitationStatus(data.status),
    inviteeUid: typeof data.inviteeUid === 'string' ? data.inviteeUid : '',
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeToMemberships(
  uid: string,
  onData: (pointers: MembershipPointer[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/memberships`;
  const q = query(collection(db, path), limit(MAX_MEMBERS_QUERY));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      // Wait for server commit before subscribing to shared list/member docs
      // so listeners never hit transient PERMISSION_DENIED during invite acceptance.
      if (snapshot.metadata.hasPendingWrites) {
        return;
      }
      const pointers: MembershipPointer[] = snapshot.docs
        .map((snap) => {
          const data = snap.data();
          return {
            listId: typeof data.listId === 'string' ? data.listId : snap.id,
            ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
            joinedAtMs: toMillis(data.joinedAt),
          };
        })
        .filter((p) => p.ownerId.length > 0 && p.listId.length > 0);
      onData(pointers);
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
 * Subscribes live to a shared list document and the current user's member role.
 * Immediately invokes onAccessLost if the owner removes the member or deletes the list.
 */
export function subscribeToSharedList(
  pointer: MembershipPointer,
  myUid: string,
  onData: (list: TodoList) => void,
  onAccessLost: (listId: string) => void
): Unsubscribe {
  const listRef = doc(db, `users/${pointer.ownerId}/lists/${pointer.listId}`);
  const memberRef = doc(
    db,
    `users/${pointer.ownerId}/lists/${pointer.listId}/members/${myUid}`
  );

  let latestList: {
    name: string;
    ownerId: string;
    ownerEmail: string;
    createdAtMs: number;
    updatedAtMs: number;
  } | null = null;
  let latestRole: MemberRole | null = null;
  let listReady = false;
  let memberReady = false;

  const emit = () => {
    if (!listReady || !memberReady) return;
    if (!latestList || !latestRole) {
      onAccessLost(pointer.listId);
      return;
    }
    onData({
      id: pointer.listId,
      name: latestList.name,
      ownerId: latestList.ownerId,
      ownerEmail: latestList.ownerEmail,
      hasExplicitOwner: true,
      myRole: latestRole,
      createdAtMs: latestList.createdAtMs,
      updatedAtMs: latestList.updatedAtMs,
    });
  };

  const unsubMember = onSnapshot(
    memberRef,
    (snap) => {
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return;
        memberReady = true;
        latestRole = null;
        onAccessLost(pointer.listId);
        return;
      }
      memberReady = true;
      latestRole = parseMemberRole(snap.data().role);
      emit();
    },
    () => {
      memberReady = true;
      latestRole = null;
      onAccessLost(pointer.listId);
    }
  );

  const unsubList = onSnapshot(
    listRef,
    (snap) => {
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return;
        listReady = true;
        latestList = null;
        onAccessLost(pointer.listId);
        return;
      }
      listReady = true;
      const data = snap.data();
      latestList = {
        name: typeof data.name === 'string' ? data.name : '',
        ownerId:
          typeof data.ownerId === 'string' && data.ownerId
            ? data.ownerId
            : pointer.ownerId,
        ownerEmail:
          typeof data.ownerEmail === 'string' ? normalizeEmail(data.ownerEmail) : '',
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
      emit();
    },
    () => {
      listReady = true;
      latestList = null;
      onAccessLost(pointer.listId);
    }
  );

  return () => {
    unsubMember();
    unsubList();
  };
}

export function subscribeToListMembers(
  ownerId: string,
  listId: string,
  onData: (members: ListMember[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${ownerId}/lists/${listId}/members`;
  const q = query(collection(db, path), limit(MAX_MEMBERS_QUERY));

  return onSnapshot(
    q,
    (snapshot) => {
      const members: ListMember[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        return {
          uid: typeof data.uid === 'string' ? data.uid : snap.id,
          role: parseMemberRole(data.role),
          email: typeof data.email === 'string' ? normalizeEmail(data.email) : '',
          displayName: typeof data.displayName === 'string' ? data.displayName : '',
          joinedAtMs: toMillis(data.joinedAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      members.sort((a, b) => a.email.localeCompare(b.email));
      onData(members);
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
 * Subscribes to invitations sent by the signed-in owner (single-field query,
 * no composite index required). Filter by listId client-side.
 */
export function subscribeToSentInvitations(
  ownerId: string,
  onData: (invitations: Invitation[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'invitations'),
    where('ownerId', '==', ownerId),
    limit(MAX_INVITES_QUERY)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const invites = snapshot.docs
        .map((snap) => mapInvitationDoc(snap.id, snap.data()))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(invites);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'invitations');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Subscribes to invitations addressed to the signed-in user's normalized email.
 */
export function subscribeToIncomingInvitations(
  userEmail: string,
  onData: (invitations: Invitation[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const normalized = normalizeEmail(userEmail);
  if (!normalized) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'invitations'),
    where('inviteeEmail', '==', normalized),
    limit(MAX_INVITES_QUERY)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const invites = snapshot.docs
        .map((snap) => mapInvitationDoc(snap.id, snap.data()))
        .filter((inv) => inv.status === 'pending')
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(invites);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'invitations');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendInvitation(params: {
  list: TodoList;
  ownerUid: string;
  ownerEmail: string;
  ownerName: string | null;
  inviteeEmailRaw: string;
  role: MemberRole;
  existingMembers: ListMember[];
}): Promise<void> {
  const { list, ownerUid, ownerEmail, ownerName, inviteeEmailRaw, role, existingMembers } =
    params;

  const check = validateInviteEmail(
    inviteeEmailRaw,
    ownerEmail,
    existingMembers.map((m) => m.email)
  );
  if (!check.valid) {
    throw new Error(check.error || 'Please enter a valid email address.');
  }

  const normalizedOwnerEmail = normalizeEmail(ownerEmail);
  const safeOwnerName = sanitizeDisplayName(ownerName);
  const inviteId = buildInvitationId(list.id, check.value);
  const inviteRef = doc(db, 'invitations', inviteId);

  try {
    // Ensure legacy lists carry ownerId/ownerEmail before inviting collaborators.
    if (!list.hasExplicitOwner) {
      await backfillLegacyListOwner(ownerUid, list.id, normalizedOwnerEmail);
    }

    const ownerInvitesSnap = await getDocs(
      query(collection(db, 'invitations'), where('ownerId', '==', ownerUid), limit(MAX_INVITES_QUERY))
    );
    const existingDoc = ownerInvitesSnap.docs.find((snap) => snap.id === inviteId);
    if (existingDoc) {
      const existingData = existingDoc.data();
      if (existingData.status === 'pending') {
        throw new Error('An invitation is already pending for this email address.');
      }
      await updateDoc(inviteRef, {
        listName: list.name,
        ownerName: safeOwnerName,
        role,
        status: 'pending',
        inviteeUid: '',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(inviteRef, {
      listId: list.id,
      listName: list.name,
      ownerId: ownerUid,
      ownerEmail: normalizedOwnerEmail,
      ownerName: safeOwnerName,
      inviteeEmail: check.value,
      role,
      status: 'pending',
      inviteeUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'An invitation is already pending for this email address.'
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `invitations/${inviteId}`);
  }
}

export async function revokeInvitation(inviteId: string): Promise<void> {
  const path = `invitations/${inviteId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically accepts a pending invitation:
 *  1. Creates member doc under users/{ownerId}/lists/{listId}/members/{uid}
 *  2. Creates private membership pointer under users/{uid}/memberships/{listId}
 *  3. Marks invitation as accepted with inviteeUid = uid
 */
export async function acceptInvitation(
  invitation: Invitation,
  user: { uid: string; email: string; displayName: string | null }
): Promise<void> {
  const inviteRef = doc(db, 'invitations', invitation.id);
  const memberRef = doc(
    db,
    `users/${invitation.ownerId}/lists/${invitation.listId}/members/${user.uid}`
  );
  const pointerRef = doc(db, `users/${user.uid}/memberships/${invitation.listId}`);

  try {
    const batch = writeBatch(db);
    batch.set(memberRef, {
      uid: user.uid,
      role: invitation.role,
      email: normalizeEmail(user.email),
      displayName: sanitizeDisplayName(user.displayName),
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(pointerRef, {
      ownerId: invitation.ownerId,
      listId: invitation.listId,
      joinedAt: serverTimestamp(),
    });
    batch.update(inviteRef, {
      status: 'accepted',
      inviteeUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invitations/${invitation.id}`);
  }
}

export async function declineInvitation(invitation: Invitation, uid: string): Promise<void> {
  const path = `invitations/${invitation.id}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'declined',
      inviteeUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(
  ownerId: string,
  listId: string,
  memberUid: string,
  nextRole: MemberRole
): Promise<void> {
  const path = `users/${ownerId}/lists/${listId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, path), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMemberFromList(
  ownerId: string,
  listId: string,
  memberUid: string
): Promise<void> {
  const memberRef = doc(db, `users/${ownerId}/lists/${listId}/members/${memberUid}`);
  const pointerRef = doc(db, `users/${memberUid}/memberships/${listId}`);
  try {
    const batch = writeBatch(db);
    batch.delete(memberRef);
    batch.delete(pointerRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `users/${ownerId}/lists/${listId}/members/${memberUid}`
    );
  }
}

export async function leaveSharedList(
  ownerId: string,
  listId: string,
  myUid: string
): Promise<void> {
  const memberRef = doc(db, `users/${ownerId}/lists/${listId}/members/${myUid}`);
  const pointerRef = doc(db, `users/${myUid}/memberships/${listId}`);
  try {
    const batch = writeBatch(db);
    batch.delete(memberRef);
    batch.delete(pointerRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${myUid}/memberships/${listId}`);
  }
}

/**
 * Deletes a stale membership pointer quietly after access has already been revoked.
 */
export async function deleteStaleMembershipPointer(
  myUid: string,
  listId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, `users/${myUid}/memberships/${listId}`));
  } catch {
    // Best-effort cleanup only.
  }
}
