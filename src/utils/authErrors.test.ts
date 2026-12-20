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
  ] as const;

  for (const [code, pattern] of cases) {
    const message = getAuthErrorMessage({ code }, 'login');
    assert.match(message, pattern);
    assert.equal(message.includes('auth/'), false, `Message leaked raw code for ${code}`);
  }
});

test('getAuthErrorMessage falls back safely for unknown errors without leaking raw codes', () => {
  const message = getAuthErrorMessage({ code: 'auth/some-obscure-internal-code' }, 'signup');
  assert.equal(message.includes('auth/'), false);
  assert.match(message, /create your account/i);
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
