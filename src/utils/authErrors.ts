/**
 * Maps Firebase Auth and Firestore error codes to plain-language user messages.
 * Never returns raw Firebase error codes (e.g. "auth/invalid-credential").
 */

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/missing-email': 'Please enter your email address.',
  'auth/missing-password': 'Please enter your password.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/email-already-in-use':
    'An account with this email already exists. Try logging in instead.',
  'auth/invalid-credential':
    'Incorrect email or password. Please check your details and try again.',
  'auth/user-not-found':
    'Incorrect email or password. Please check your details and try again.',
  'auth/wrong-password':
    'Incorrect email or password. Please check your details and try again.',
  'auth/user-disabled':
    'This account has been disabled. Please contact support for help.',
  'auth/too-many-requests':
    'Too many failed attempts. Please wait a moment and try again.',
  'auth/network-request-failed':
    'Unable to connect. Please check your internet connection and try again.',
  'auth/operation-not-allowed':
    'Email and password sign-in is not enabled yet for this project. Enable it in Firebase Console under Authentication > Sign-in method.',
  'auth/invalid-login-credentials':
    'Incorrect email or password. Please check your details and try again.',
  'auth/popup-blocked':
    'The sign-in popup was blocked by your browser. Please allow popups for this site and try again.',
  'auth/popup-closed-by-user':
    'Sign-in was cancelled before finishing. Please try again.',
  'auth/cancelled-popup-request':
    'Sign-in was cancelled. Please try again.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method. Please log in with your original method first.',
  'auth/unauthorized-domain':
    'This domain is not authorized for sign-in yet. Add it under Firebase Console > Authentication > Settings > Authorized domains.',
  'auth/requires-recent-login':
    'For your security, please log out and sign back in before adding or changing your email address.',
};

export type AuthErrorMode =
  | 'login'
  | 'signup'
  | 'google'
  | 'github'
  | 'logout'
  | 'email-update'
  | 'verification';

export function extractFirebaseErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object') {
    return null;
  }
  const maybeCode = (error as { code?: unknown }).code;
  if (typeof maybeCode === 'string' && maybeCode.length > 0) {
    return maybeCode;
  }
  return null;
}

export function getAuthErrorMessage(
  error: unknown,
  mode: AuthErrorMode = 'login'
): string {
  const code = extractFirebaseErrorCode(error);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    if (mode === 'github') {
      return code === 'auth/popup-closed-by-user'
        ? 'GitHub sign-in was cancelled before finishing. Please try again.'
        : 'GitHub sign-in was cancelled. Please try again.';
    }
    if (mode === 'google') {
      return code === 'auth/popup-closed-by-user'
        ? 'Google sign-in was cancelled before finishing. Please try again.'
        : 'Google sign-in was cancelled. Please try again.';
    }
  }

  if (code === 'auth/operation-not-allowed') {
    if (mode === 'github') {
      return 'GitHub sign-in is not enabled yet for this project. Enable it in Firebase Console under Authentication > Sign-in method.';
    }
    if (mode === 'google') {
      return 'Google sign-in is not enabled yet for this project. Enable it in Firebase Console under Authentication > Sign-in method.';
    }
  }

  if (code === 'auth/too-many-requests' && mode === 'verification') {
    return 'Too many verification emails have been sent recently. Please wait a minute before trying again.';
  }

  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }
  if (mode === 'verification') {
    return 'We could not send the verification email right now. Please wait a moment and try again.';
  }
  if (mode === 'github') {
    return 'We could not complete GitHub sign-in right now. Please try again.';
  }
  if (mode === 'google') {
    return 'We could not complete Google sign-in right now. Please try again.';
  }
  if (mode === 'email-update') {
    return 'We could not send a verification link to that email right now. Please try again.';
  }
  if (mode === 'signup') {
    return 'We could not create your account right now. Please try again.';
  }
  if (mode === 'logout') {
    return 'We could not log you out right now. Please try again.';
  }
  return 'Incorrect email or password, or a connection issue occurred. Please try again.';
}

export function getFriendlyDataError(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
      return 'You do not have permission to perform this action.';
    }
    if (lower.includes('quota exceeded')) {
      return 'Database usage limit reached for today. Please try again later.';
    }
    if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
      return 'Unable to reach the server. Please check your connection and try again.';
    }
  }
  return fallback;
}
