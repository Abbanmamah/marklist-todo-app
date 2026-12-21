export interface AuthProviderInfoLike {
  providerId: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}

export interface AuthUserLike {
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
  providerData?: readonly AuthProviderInfoLike[] | null;
}

export interface ResolvedUserIdentity {
  displayName: string | null;
  email: string;
  photoURL: string | null;
  hasEmail: boolean;
  initials: string;
  isGitHubOnly: boolean;
}

function safeHttpUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function buildInitials(source: string): string {
  const clean = source.trim();
  if (!clean) return 'U';
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Resolves a consistent display identity across Email/Password, Google, and
 * GitHub accounts — including GitHub users who keep their email private.
 */
export function resolveUserIdentity(user: AuthUserLike | null | undefined): ResolvedUserIdentity {
  if (!user) {
    return {
      displayName: null,
      email: '',
      photoURL: null,
      hasEmail: false,
      initials: 'U',
      isGitHubOnly: false,
    };
  }

  const providers = user.providerData ?? [];
  const hasGitHub = providers.some((p) => p.providerId === 'github.com');
  const isGitHubOnly = hasGitHub && providers.every((p) => p.providerId === 'github.com');

  const topEmail = user.email?.trim() ?? '';
  const providerEmail =
    providers.find((p) => typeof p.email === 'string' && p.email.trim().length > 0)?.email?.trim() ??
    '';
  const email = topEmail || providerEmail;

  const topName = user.displayName?.trim() ?? '';
  const providerName =
    providers
      .find((p) => typeof p.displayName === 'string' && p.displayName.trim().length > 0)
      ?.displayName?.trim() ?? '';
  const rawName = topName || providerName;

  const displayName = rawName || (!email && hasGitHub ? 'GitHub user' : null);

  const photoURL =
    safeHttpUrl(user.photoURL) ??
    providers.map((p) => safeHttpUrl(p.photoURL)).find((u) => u !== null) ??
    null;

  const initialsSource = displayName || (email ? email.split('@')[0] : 'U');

  return {
    displayName,
    email,
    photoURL,
    hasEmail: email.length > 0,
    initials: buildInitials(initialsSource),
    isGitHubOnly,
  };
}

export interface VerificationCheckInput {
  emailVerified?: boolean;
  signInProvider?: string | null;
  providerData?: readonly AuthProviderInfoLike[] | null;
}

const TRUSTED_OAUTH_PROVIDERS = new Set(['google.com', 'github.com']);

/**
 * Mirrors firestore.rules `isVerifiedUser()` on the client:
 * allows users whose email is verified OR who signed in via Google or GitHub
 * (including GitHub users with private/unverified emails).
 */
export function isUserAllowedPastVerificationGate(
  input: VerificationCheckInput | null | undefined
): boolean {
  if (!input) return false;
  if (input.emailVerified === true) return true;
  if (input.signInProvider && TRUSTED_OAUTH_PROVIDERS.has(input.signInProvider)) {
    return true;
  }
  if (!input.signInProvider) {
    const providers = input.providerData ?? [];
    if (
      providers.length > 0 &&
      providers.every((p) => TRUSTED_OAUTH_PROVIDERS.has(p.providerId))
    ) {
      return true;
    }
  }
  return false;
}
