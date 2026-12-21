# NEXORA Marklist — Private To-Do List Web App

NEXORA Marklist is a responsive To-Do List web application with real user accounts backed by Firebase Authentication and Cloud Firestore. Every list and task is stored on the server, isolated per user via Firestore Security Rules, and synced across devices.

## What Was Built

- **Authentication**: Sign up with email and password, log in, and log out. Sessions persist across refreshes via Firebase Auth state listeners, with a loading gate so protected routes never flash before auth resolves. Signed-out visitors are redirected to `/login`. All validation and Firebase error codes are translated into plain-language messages.
- **Lists**: Create named lists (empty names rejected), rename lists inline, delete lists only after a confirmation dialog naming the list (deleting all child items in bounded Firestore write batches), and view open counts (for example, `3 open`) next to each list.
- **Items**: Add items (empty text rejected), edit item text inline, mark items done or open again, and delete items. Open items appear above completed items; within each group, items are sorted oldest first. Completed items are struck through and muted.
- **Responsive & Accessible**: Works across phone and desktop viewports with a slide-over drawer on mobile, native labels, keyboard-operable controls, visible focus states, and specific `aria-label` attributes on icon-only buttons.

## Stack & Hosting

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router, Lucide Icons
- **Backend / Database**: Firebase Authentication (Email/Password) and Cloud Firestore
- **Hosting**: Google AI Studio / Cloud Run (or any static HTTPS host that supports SPA route rewrites)

## Data Model

All data lives strictly under the authenticated user's UID path:

- `users/{uid}/lists/{listId}`
  - `name` (`string`, 1–100 chars, non-whitespace)
  - `createdAt` (`timestamp`, server-generated, immutable)
  - `updatedAt` (`timestamp`, server-generated)
- `users/{uid}/lists/{listId}/items/{itemId}`
  - `text` (`string`, 1–300 chars, non-whitespace)
  - `done` (`boolean`)
  - `createdAt` (`timestamp`, server-generated, immutable)
  - `updatedAt` (`timestamp`, server-generated)

No lists, items, users, or passwords are stored in `localStorage`, `sessionStorage`, or mock arrays.

## Security Rules Summary

Rules are defined in `firestore.rules` (see also `firebase-blueprint.json` and `security_spec.md`):

- **Default Deny**: All paths outside the rules below are denied by default (`allow read, write: if false;`).
- **Owner Isolation**: Users can only `get`, `list`, `create`, `update`, and `delete` documents under their own `users/{userId}` path (`request.auth != null && request.auth.uid == userId`).
- **Strict Validation**:
  - `name` must be a non-empty trimmed string between `1` and `100` characters.
  - `text` must be a non-empty trimmed string between `1` and `300` characters.
  - `done` must be a `boolean`.
  - Unknown/extra fields are rejected via `hasAll` / `hasOnly` checks.
  - `createdAt` and `updatedAt` must match `request.time` on create; `createdAt` is immutable on update and `updatedAt` must match `request.time`.
  - Update operations are scoped with `affectedKeys().hasOnly(...)`.
  - Creating an item verifies its parent list document exists.
  - Document IDs on single-document operations are validated against `^[a-zA-Z0-9_\-]+$` (1–128 chars).

> Note: Per the exercise brief, newly registered Email/Password accounts go straight into the app and can immediately create lists, so `email_verified == true` is intentionally not required in `firestore.rules`. Review and harden the rules (for example, adding email verification) before launching to a broad public audience.

## Running Locally (Step by Step)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create or select a Firebase project**
   - Open the [Firebase Console](https://console.firebase.google.com/) and create a project (or use the provisioned project `fleet-micron-qdrm3`).
   - Add a **Web App** in Project Settings and copy its public web config values.
   - Create a **Cloud Firestore** database.

3. **Enable Email/Password authentication**
   - In the Firebase Console, open **Authentication** -> **Sign-in method**.
   - Select **Email/Password**, toggle **Enable** on, and click **Save**.
   - Under **Authentication** -> **Settings** -> **Authorized domains**, make sure your local domain (`localhost`) and your published live HTTPS domain are listed.

4. **Configure environment variables**
   - Copy `.env.example` to `.env.local`:
     ```bash
     cp .env.example .env.local
     ```
   - Fill in the `VITE_FIREBASE_*` placeholders with your Firebase Web App values. (Never commit `.env.local`, service-account JSON files, or private keys. `.env*` files are git-ignored by default.)

5. **Deploy `firestore.rules`**
   - Install Firebase CLI if needed (`npm install -g firebase-tools`), sign in (`firebase login`), and deploy the rules:
     ```bash
     firebase deploy --only firestore:rules
     ```
   - Make sure your Firebase CLI target points to the same database ID configured in `VITE_FIREBASE_DATABASE_ID` / `firebase-applet-config.json`.

6. **Run the unit tests and start the dev server**
   ```bash
   npx tsx --test src/utils/todoRules.test.ts src/utils/authErrors.test.ts
   npm run dev
   ```
   Open `http://localhost:3000`.

7. **Production build**
   ```bash
   npm run build
   ```

## Known Issues & Notes

- **Manual Firebase Console step required**: Provisioning sets up the Firestore database and web config, but **Email/Password sign-in must be enabled manually** in Firebase Console -> Authentication -> Sign-in method before new users can sign up or log in.
- **No email verification gate**: New users can create and edit lists immediately after sign-up without verifying their email address.
- **Bounded client queries**: Lists are fetched with `limit(100)` and items with `limit(500)`. Deleting a list deletes child items in chunks of `400` inside Firestore write batches.
- **Cross-user URL protection**: Navigating directly to `/lists/{otherListId}` while signed in queries only under your own `users/{yourUid}/lists/{otherListId}` path and shows a "List not found" state.
