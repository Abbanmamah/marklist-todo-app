import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Loader2, LogOut, Mail, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../utils/authErrors';

const RESEND_COOLDOWN_SECONDS = 30;

function remainingCooldown(sentAt: number): number {
  if (!sentAt) return 0;
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  return Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed);
}

export function VerifyEmailPage() {
  const {
    user,
    verificationNotice,
    sendVerificationEmail,
    refreshVerificationStatus,
    logOut,
  } = useAuth();
  const navigate = useNavigate();

  const email = user?.email ?? verificationNotice?.email ?? 'your email address';
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [cooldown, setCooldown] = useState(() =>
    verificationNotice?.status === 'sent' ? remainingCooldown(verificationNotice.sentAt) : 0
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!verificationNotice) return;
    if (verificationNotice.status === 'sending') {
      setStatusMessage(`Sending a verification link to ${email}...`);
      setErrorMessage(null);
    } else if (verificationNotice.status === 'sent') {
      setCooldown(remainingCooldown(verificationNotice.sentAt));
      setStatusMessage(
        `We sent a verification link to ${email}. Check your inbox and spam folder, then click “I’ve verified — continue”.`
      );
      setErrorMessage(null);
    } else if (verificationNotice.status === 'failed') {
      setStatusMessage(null);
      setErrorMessage(
        'We could not send the first verification email automatically. Please click Resend verification email below.'
      );
    }
  }, [verificationNotice, email]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const busy = checking || resending || loggingOut || verificationNotice?.status === 'sending';

  const handleCheckVerified = async () => {
    if (busy) return;
    setChecking(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const verified = await refreshVerificationStatus();
      if (verified) {
        navigate('/', { replace: true });
      } else {
        setErrorMessage(
          'Your email is not verified yet. Please open the link we sent to your inbox or spam folder, then try again.'
        );
      }
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, 'verification'));
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (busy || cooldown > 0) return;
    setResending(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await sendVerificationEmail();
      setStatusMessage(
        `A new verification link has been sent to ${email}. Check your inbox and spam folder.`
      );
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, 'verification'));
    } finally {
      setResending(false);
    }
  };

  const handleLogOut = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setErrorMessage(null);
    try {
      await logOut();
      navigate('/login', { replace: true });
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, 'logout'));
      setLoggingOut(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <aside
        className="hidden flex-col justify-between border-r border-[#E4E7EC] bg-[#F6F7F9] p-12 lg:flex"
        aria-label="About NEXORA Marklist"
      >
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2255D6] text-white"
            aria-hidden="true"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#14181F] whitespace-nowrap">
            NEXORA Marklist
          </span>
        </div>

        <div className="max-w-md">
          <h2 className="text-[clamp(1.75rem,2.5vw,2.35rem)] leading-[1.18] font-semibold tracking-tight text-[#14181F] [text-wrap:balance]">
            Confirm your email to protect your account.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#5A6472]">
            Verifying your email unlocks your private lists and ensures only you can access or
            share them.
          </p>
        </div>

        <p className="text-xs text-[#8A93A1]">Available on phone and desktop</p>
      </aside>

      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2255D6] text-white"
              aria-hidden="true"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#14181F] whitespace-nowrap">
              NEXORA Marklist
            </span>
          </div>

          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#2255D6]"
            aria-hidden="true"
          >
            <Mail className="h-5 w-5" />
          </span>

          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#14181F] sm:text-[28px]">
            Verify your email
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5A6472]">
            Before entering NEXORA Marklist, please confirm your email address:{' '}
            <strong className="font-medium text-[#14181F]" data-verify-email={email}>
              {email}
            </strong>
            . Check your inbox and spam folder for the verification link.
          </p>

          {statusMessage && (
            <div
              role="status"
              data-verify-status="true"
              className="mt-6 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm leading-relaxed text-[#166534]"
            >
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              data-verify-error="true"
              className="mt-6 rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-4 py-3 text-sm leading-relaxed text-[#9B1C1C]"
            >
              {errorMessage}
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => void handleCheckVerified()}
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap"
            >
              {checking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              {checking ? 'Checking verification...' : "I've verified — continue"}
            </button>

            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={busy || cooldown > 0}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4D9E1] bg-white px-4 py-2.5 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
            >
              {resending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {resending
                ? 'Sending...'
                : cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : 'Resend verification email'}
            </button>

            <button
              type="button"
              onClick={() => void handleLogOut()}
              disabled={busy}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-[#5A6472] transition-colors hover:bg-[#F6F7F9] hover:text-[#14181F] disabled:opacity-60 whitespace-nowrap"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              {loggingOut ? 'Logging out...' : 'Log out / use a different account'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
