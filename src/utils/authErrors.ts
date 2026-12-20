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
};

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
  mode: 'login' | 'signup' | 'logout' = 'login'
): string {
  const code = extractFirebaseErrorCode(error);
  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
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
