import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { validateEmail } from '../utils/todoRules';

const RESET_CONFIRMATION_MESSAGE =
  'If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.';

const COOLDOWN_SECONDS = 30;

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || cooldown > 0) return;

    const check = validateEmail(email);
    setEmailError(check.error);
    if (!check.valid) {
      return;
    }

    setSending(true);
    try {
      await sendPasswordReset(check.value);
    } catch {
      // Intentionally swallow account-existence and provider errors so we never
      // reveal whether an email is registered or expose raw Firebase error codes.
    } finally {
      setSending(false);
      setSubmitted(true);
      setCooldown(COOLDOWN_SECONDS);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      {/* Left brand panel on desktop */}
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
            Get back into your account safely.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#5A6472]">
            We will email you a password reset link if your address has a NEXORA Marklist
            account. Your lists and items stay untouched.
          </p>
        </div>

        <p className="text-xs text-[#8A93A1]">Available on phone and desktop</p>
      </aside>

      {/* Right recovery form panel */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-[400px]">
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

          <h1 className="text-2xl font-semibold tracking-tight text-[#14181F] sm:text-[28px]">
            Reset your password
          </h1>
          <p className="mt-2 text-sm text-[#5A6472]">
            Enter your account email and we will send you a link to set a new password.
          </p>

          {submitted && (
            <div
              role="status"
              aria-live="polite"
              data-reset-confirmation="true"
              className="mt-6 flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm leading-relaxed text-[#166534]"
            >
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{RESET_CONFIRMATION_MESSAGE}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="reset-email"
                className="block text-sm font-medium text-[#14181F]"
              >
                Email address
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'reset-email-error' : undefined}
                placeholder="you@example.com"
                disabled={sending}
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-[15px] text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
                  emailError
                    ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                    : 'border-[#D4D9E1] hover:border-[#B5BECB]'
                }`}
              />
              {emailError && (
                <p id="reset-email-error" role="alert" className="mt-1.5 text-sm text-[#B42318]">
                  {emailError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={sending || cooldown > 0}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap"
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {sending
                ? 'Sending reset link...'
                : cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : 'Send reset link'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-[#5A6472]">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-medium text-[#2255D6] underline-offset-4 hover:underline whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
