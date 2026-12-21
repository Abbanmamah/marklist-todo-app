import test from 'node:test';
import assert from 'node:assert/strict';
import { isUserAllowedPastVerificationGate, resolveUserIdentity } from './userIdentity';

test('resolveUserIdentity handles email/password user cleanly', () => {
  const id = resolveUserIdentity({
    email: 'ada@example.com',
    displayName: null,
    photoURL: null,
    providerData: [{ providerId: 'password', email: 'ada@example.com' }],
  });
  assert.equal(id.displayName, null);
  assert.equal(id.email, 'ada@example.com');
  assert.equal(id.photoURL, null);
  assert.equal(id.hasEmail, true);
  assert.equal(id.initials, 'AD');
  assert.equal(id.isGitHubOnly, false);
});

test('resolveUserIdentity handles GitHub user with display name, avatar, and private email', () => {
  const id = resolveUserIdentity({
    email: null,
    displayName: 'Grace Hopper',
    photoURL: 'https://avatars.githubusercontent.com/u/1234?v=4',
    providerData: [
      {
        providerId: 'github.com',
        displayName: 'Grace Hopper',
        email: null,
        photoURL: 'https://avatars.githubusercontent.com/u/1234?v=4',
      },
    ],
  });
  assert.equal(id.displayName, 'Grace Hopper');
  assert.equal(id.email, '');
  assert.equal(id.photoURL, 'https://avatars.githubusercontent.com/u/1234?v=4');
  assert.equal(id.hasEmail, false);
  assert.equal(id.initials, 'GH');
  assert.equal(id.isGitHubOnly, true);
});

test('resolveUserIdentity falls back to "GitHub user" when both name and email are missing', () => {
  const id = resolveUserIdentity({
    email: null,
    displayName: null,
    photoURL: null,
    providerData: [{ providerId: 'github.com' }],
  });
  assert.equal(id.displayName, 'GitHub user');
  assert.equal(id.hasEmail, false);
  assert.equal(id.initials, 'GU');
  assert.equal(id.isGitHubOnly, true);
});

test('resolveUserIdentity rejects unsafe avatar URL schemes', () => {
  const id = resolveUserIdentity({
    email: 'user@example.com',
    displayName: 'Test User',
    photoURL: 'javascript:alert(1)',
    providerData: [{ providerId: 'github.com', photoURL: 'data:image/svg+xml;base64,abc' }],
  });
  assert.equal(id.photoURL, null);
});

test('isUserAllowedPastVerificationGate enforces verified email or Google/GitHub provider', () => {
  assert.equal(isUserAllowedPastVerificationGate(null), false);
  assert.equal(
    isUserAllowedPastVerificationGate({
      emailVerified: false,
      signInProvider: 'password',
      providerData: [{ providerId: 'password' }],
    }),
    false
  );
  assert.equal(
    isUserAllowedPastVerificationGate({
      emailVerified: true,
      signInProvider: 'password',
      providerData: [{ providerId: 'password' }],
    }),
    true
  );
  assert.equal(
    isUserAllowedPastVerificationGate({
      emailVerified: false,
      signInProvider: 'google.com',
      providerData: [{ providerId: 'google.com' }],
    }),
    true
  );
  assert.equal(
    isUserAllowedPastVerificationGate({
      emailVerified: false,
      signInProvider: 'github.com',
      providerData: [{ providerId: 'github.com' }],
    }),
    true
  );
  assert.equal(
    isUserAllowedPastVerificationGate({
      emailVerified: false,
      signInProvider: 'password',
      providerData: [{ providerId: 'password' }, { providerId: 'github.com' }],
    }),
    false
  );
});
