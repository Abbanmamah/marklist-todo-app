# Security Specification — Marklist

## 1. Data Invariants

1. **Strict Tenant Isolation**: Every document lives under `users/{userId}/lists/{listId}` or `users/{userId}/lists/{listId}/items/{itemId}`. Access requires `request.auth != null && request.auth.uid == userId`.
2. **Default Deny**: Every other path in Firestore (including root documents, other users' trees, and arbitrary collections) is denied by default.
3. **Parent Integrity**: A `TodoItem` may only be created if its parent `TodoList` document already exists at `/users/{userId}/lists/{listId}`.
4. **Strict Schema & Size Limits**:
   - `TodoList`: only keys `['name', 'createdAt', 'updatedAt']`; `name` is a non-empty string with at least one non-whitespace character and length `1..100`.
   - `TodoItem`: only keys `['text', 'done', 'createdAt', 'updatedAt']`; `text` is a non-empty string with at least one non-whitespace character and length `1..300`; `done` is a boolean.
5. **Temporal Integrity & Immutability**:
   - On `create`: `createdAt == request.time` and `updatedAt == request.time`.
   - On `update`: `createdAt == existing().createdAt` and `updatedAt == request.time`.
6. **Path ID Hardening**: Single-document operations (`get`, `create`, `update`, `delete`) require `listId` and `itemId` to match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
7. **Email Verification Note**: Per product brief requirements, newly registered Email/Password users are taken straight into the app and must be able to create lists immediately without clicking a verification link first. Therefore `request.auth.token.email_verified == true` is intentionally not gated on `users/{userId}` writes.

## 2. The "Dirty Dozen" Attack Payloads

1. **Unauthenticated read of another user's list**: `GET /users/alice/lists/list1` with `auth = null` -> `PERMISSION_DENIED`.
2. **Cross-user read (URL/API tampering)**: `GET /users/alice/lists/list1` with `auth.uid = 'bob'` -> `PERMISSION_DENIED`.
3. **Cross-user list query**: `LIST /users/alice/lists` with `auth.uid = 'bob'` -> `PERMISSION_DENIED`.
4. **Cross-user item write**: `CREATE /users/alice/lists/list1/items/item1` with `auth.uid = 'bob'` -> `PERMISSION_DENIED`.
5. **Empty list name**: `CREATE /users/alice/lists/list1` with `{ name: "", createdAt: serverTime, updatedAt: serverTime }` -> `PERMISSION_DENIED`.
6. **Whitespace-only item text**: `CREATE /users/alice/lists/list1/items/item1` with `{ text: "   \n\t  ", done: false, createdAt: serverTime, updatedAt: serverTime }` -> `PERMISSION_DENIED`.
7. **Oversized list name (>100 chars)**: `CREATE /users/alice/lists/list1` with `name = "a".repeat(101)` -> `PERMISSION_DENIED`.
8. **Oversized item text (>300 chars)**: `CREATE /users/alice/lists/list1/items/item1` with `text = "a".repeat(301)` -> `PERMISSION_DENIED`.
9. **Type poisoning (`done` as string)**: `UPDATE /users/alice/lists/list1/items/item1` with `{ done: "true", updatedAt: serverTime }` -> `PERMISSION_DENIED`.
10. **Shadow field injection**: `CREATE /users/alice/lists/list1` with `{ name: "Groceries", isAdmin: true, createdAt: serverTime, updatedAt: serverTime }` -> `PERMISSION_DENIED`.
11. **Forged / mutated `createdAt`**: `UPDATE /users/alice/lists/list1` changing `createdAt` to a client timestamp -> `PERMISSION_DENIED`.
12. **Orphan item creation**: `CREATE /users/alice/lists/missing-list/items/item1` where parent list does not exist -> `PERMISSION_DENIED`.
13. **ID poisoning**: `CREATE /users/alice/lists/<150-char-invalid-id>` -> `PERMISSION_DENIED`.
14. **Arbitrary collection write**: `CREATE /public/hack` with `auth.uid = 'alice'` -> `PERMISSION_DENIED`.
