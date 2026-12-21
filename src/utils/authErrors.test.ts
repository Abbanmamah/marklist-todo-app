import test from 'node:test';
import assert from 'node:assert/strict';
import { getAuthErrorMessage, getFriendlyDataError } from './authErrors';

test('getAuthErrorMessage maps known Firebase auth codes cleanly without exposing raw codes', () => {
  const cases = [
    ['auth/invalid-email', /valid email/i],
    ['auth/weak-password', /at least 6 characters/i],
    ['auth/email-already-in-use', /already exists/i],
    ['auth/invalid-credential', /Incorrect email or password/i],
    ['auth/wrong-password', /Incorrect email or password/i],
    ['auth/user-not-found', /Incorrect email or password/i],
    ['auth/operation-not-allowed', /Firebase Console/i],
    ['auth/network-request-failed', /internet connection/i],
    ['auth/popup-blocked', /popup was blocked/i],
    ['auth/popup-closed-by-user', /cancelled/i],
    ['auth/cancelled-popup-request', /cancelled/i],
    ['auth/account-exists-with-different-credential', /original method/i],
    ['auth/unauthorized-domain', /Authorized domains/i],
  ] as const;

  for (const [code, pattern] of cases) {
    const message = getAuthErrorMessage({ code }, 'login');
    assert.match(message, pattern);
    assert.equal(message.includes('auth/'), false, `Message leaked raw code for ${code}`);
  }
});

test('getAuthErrorMessage falls back safely for unknown errors without leaking raw codes', () => {
  const signupMessage = getAuthErrorMessage({ code: 'auth/some-obscure-internal-code' }, 'signup');
  assert.equal(signupMessage.includes('auth/'), false);
  assert.match(signupMessage, /create your account/i);

  const googleMessage = getAuthErrorMessage({ code: 'auth/other-google-error' }, 'google');
  assert.equal(googleMessage.includes('auth/'), false);
  assert.match(googleMessage, /Google sign-in/i);

  const githubMessage = getAuthErrorMessage({ code: 'auth/other-github-error' }, 'github');
  assert.equal(githubMessage.includes('auth/'), false);
  assert.match(githubMessage, /GitHub sign-in/i);

  const githubCancelled = getAuthErrorMessage({ code: 'auth/popup-closed-by-user' }, 'github');
  assert.match(githubCancelled, /GitHub sign-in was cancelled/i);
  assert.equal(githubCancelled.includes('auth/'), false);

  const githubNotEnabled = getAuthErrorMessage({ code: 'auth/operation-not-allowed' }, 'github');
  assert.match(githubNotEnabled, /GitHub sign-in is not enabled/i);
  assert.equal(githubNotEnabled.includes('auth/'), false);

  const emailUpdateErr = getAuthErrorMessage({ code: 'auth/requires-recent-login' }, 'email-update');
  assert.match(emailUpdateErr, /log out and sign back in/i);
  assert.equal(emailUpdateErr.includes('auth/'), false);

  const conflictErr = getAuthErrorMessage(
    { code: 'auth/account-exists-with-different-credential' },
    'github'
  );
  assert.match(conflictErr, /already exists with this email/i);
  assert.match(conflictErr, /original method first/i);
  assert.equal(conflictErr.includes('auth/'), false);

  const verifyRateLimit = getAuthErrorMessage({ code: 'auth/too-many-requests' }, 'verification');
  assert.match(verifyRateLimit, /too many verification emails/i);
  assert.equal(verifyRateLimit.includes('auth/'), false);

  const verifyFallback = getAuthErrorMessage({ code: 'auth/internal-error' }, 'verification');
  assert.match(verifyFallback, /verification email/i);
  assert.equal(verifyFallback.includes('auth/'), false);
});

test('getFriendlyDataError translates permission and quota errors', () => {
  assert.match(
    getFriendlyDataError(new Error('FirebaseError: Missing or insufficient permissions'), 'Failed'),
    /permission/i
  );
  assert.match(
    getFriendlyDataError(new Error('Quota exceeded for free daily reads'), 'Failed'),
    /usage limit/i
  );
  assert.equal(getFriendlyDataError(new Error('unknown'), 'Could not save list.'), 'Could not save list.');
});
