import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GithubAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import { auth } from '../firebase';
import { isUserAllowedPastVerificationGate } from '../utils/userIdentity';

const LIVE_AUTH_REDIRECT_URL = 'https://marklist.ai.studio/login';

export interface SignUpResult {
  initialEmailSent: boolean;
}

export interface VerificationNotice {
  status: 'sending' | 'sent' | 'failed';
  email: string;
  sentAt: number;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isVerified: boolean;
  verificationNotice: VerificationNotice | null;
  signUp: (email: string, password: string) => Promise<SignUpResult>;
  logIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGitHub: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  requestEmailUpdate: (newEmail: string) => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function resolveUserVerification(
  targetUser: User | null,
  forceRefresh = false
): Promise<boolean> {
  if (!targetUser) return false;
  try {
    const tokenResult = await targetUser.getIdTokenResult(forceRefresh);
    return isUserAllowedPastVerificationGate({
      emailVerified: tokenResult.claims.email_verified === true || targetUser.emailVerified,
      signInProvider: tokenResult.signInProvider ?? null,
      providerData: targetUser.providerData,
    });
  } catch {
    return isUserAllowedPastVerificationGate({
      emailVerified: targetUser.emailVerified,
      signInProvider: null,
      providerData: targetUser.providerData,
    });
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<VerificationNotice | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        if (!active) return;
        setUser(null);
        setIsVerified(false);
        setVerificationNotice(null);
        setAuthReady(true);
        return;
      }

      void resolveUserVerification(currentUser, false).then((verified) => {
        if (!active) return;
        setUser(currentUser);
        setIsVerified(verified);
        if (verified) {
          setVerificationNotice(null);
        }
        setAuthReady(true);
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<SignUpResult> => {
    setVerificationNotice({ status: 'sending', email, sentAt: 0 });
    let credential;
    try {
      credential = await createUserWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setVerificationNotice(null);
      throw err;
    }

    let initialEmailSent = true;
    try {
      await sendEmailVerification(credential.user, {
        url: LIVE_AUTH_REDIRECT_URL,
        handleCodeInApp: false,
      });
      setVerificationNotice({
        status: 'sent',
        email: credential.user.email ?? email,
        sentAt: Date.now(),
      });
    } catch {
      initialEmailSent = false;
      setVerificationNotice({
        status: 'failed',
        email: credential.user.email ?? email,
        sentAt: 0,
      });
    }
    const verified = await resolveUserVerification(credential.user, false);
    setUser(credential.user);
    setIsVerified(verified);
    return { initialEmailSent };
  }, []);

  const logIn = useCallback(async (email: string, password: string) => {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const verified = await resolveUserVerification(credential.user, true);
    setUser(credential.user);
    setIsVerified(verified);
    if (verified) {
      setVerificationNotice(null);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(auth, provider);
    const verified = await resolveUserVerification(credential.user, false);
    setUser(credential.user);
    setIsVerified(verified);
    setVerificationNotice(null);
  }, []);

  const signInWithGitHub = useCallback(async () => {
    const provider = new GithubAuthProvider();
    provider.addScope('user:email');
    const credential = await signInWithPopup(auth, provider);
    const verified = await resolveUserVerification(credential.user, false);
    setUser(credential.user);
    setIsVerified(verified);
    setVerificationNotice(null);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email, {
      url: LIVE_AUTH_REDIRECT_URL,
      handleCodeInApp: false,
    });
  }, []);

  const sendVerificationEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please log in again to resend the verification email.');
    }
    await sendEmailVerification(current, {
      url: LIVE_AUTH_REDIRECT_URL,
      handleCodeInApp: false,
    });
    setVerificationNotice({
      status: 'sent',
      email: current.email ?? '',
      sentAt: Date.now(),
    });
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) {
      setUser(null);
      setIsVerified(false);
      setVerificationNotice(null);
      return false;
    }
    await current.reload();
    const refreshed = auth.currentUser ?? current;
    // Force-refresh ID token so Firestore rules immediately see email_verified: true.
    const verified = await resolveUserVerification(refreshed, true);
    setUser(refreshed);
    setIsVerified(verified);
    if (verified) {
      setVerificationNotice(null);
    }
    return verified;
  }, []);

  const requestEmailUpdate = useCallback(async (newEmail: string) => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('You must be signed in to add an email address.');
    }
    await verifyBeforeUpdateEmail(current, newEmail);
  }, []);

  const logOut = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setIsVerified(false);
    setVerificationNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      isVerified,
      verificationNotice,
      signUp,
      logIn,
      signInWithGoogle,
      signInWithGitHub,
      sendPasswordReset,
      sendVerificationEmail,
      refreshVerificationStatus,
      requestEmailUpdate,
      logOut,
    }),
    [
      user,
      authReady,
      isVerified,
      verificationNotice,
      signUp,
      logIn,
      signInWithGoogle,
      signInWithGitHub,
      sendPasswordReset,
      sendVerificationEmail,
      refreshVerificationStatus,
      requestEmailUpdate,
      logOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
