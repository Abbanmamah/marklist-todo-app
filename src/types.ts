export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type MemberRole = 'editor' | 'viewer';
export type ListRole = 'owner' | MemberRole;
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export interface TodoList {
  id: string;
  name: string;
  ownerId: string;
  ownerEmail: string;
  hasExplicitOwner: boolean;
  myRole: ListRole;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ListMember {
  uid: string;
  role: MemberRole;
  email: string;
  displayName: string;
  joinedAtMs: number;
  updatedAtMs: number;
}

export interface MembershipPointer {
  listId: string;
  ownerId: string;
  joinedAtMs: number;
}

export interface Invitation {
  id: string;
  listId: string;
  listName: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  inviteeEmail: string;
  role: MemberRole;
  status: InvitationStatus;
  inviteeUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  priority: Priority;
  sortOrder: number;
  hasExplicitPriority: boolean;
  hasExplicitSortOrder: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ItemOrderUpdate {
  id: string;
  priority: Priority;
  sortOrder: number;
}

export interface ValidationResult {
  valid: boolean;
  value: string;
  error: string | null;
}
