import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../utils/authErrors';
import { validateEmail, validatePassword } from '../utils/todoRules';

interface AuthPageProps {
  mode: 'login' | 'signup';
}

function GoogleIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0 text-[#14181F]"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.648.5.5 5.648.5 12c0 5.084 3.292 9.397 7.868 10.918.575.106.786-.25.786-.555 0-.274-.01-1-.016-1.963-3.2.695-3.875-1.542-3.875-1.542-.523-1.328-1.277-1.682-1.277-1.682-1.044-.713.079-.699.079-.699 1.154.081 1.761 1.185 1.761 1.185 1.026 1.758 2.692 1.25 3.347.956.104-.743.402-1.25.73-1.538-2.555-.29-5.241-1.277-5.241-5.685 0-1.256.449-2.283 1.184-3.088-.119-.291-.513-1.46.112-3.044 0 0 .966-.309 3.164 1.179A11.02 11.02 0 0 1 12 6.038c.978.005 1.963.132 2.883.388 2.196-1.488 3.16-1.179 3.16-1.179.627 1.584.233 2.753.114 3.044.737.805 1.183 1.832 1.183 3.088 0 4.419-2.69 5.392-5.252 5.676.413.356.781 1.057.781 2.131 0 1.539-.014 2.78-.014 3.158 0 .308.208.666.792.554C20.212 21.393 23.5 17.082 23.5 12 23.5 5.648 18.352.5 12 .5z" />
    </svg>
  );
}

export function AuthPage({ mode }: AuthPageProps) {
  const { signUp, logIn, signInWithGoogle, signInWithGitHub } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [githubSubmitting, setGithubSubmitting] = useState(false);

  const isSignup = mode === 'signup';
  const busy = submitting || googleSubmitting || githubSubmitting;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const emailCheck = validateEmail(email);
    const passwordCheck = validatePassword(password, mode);

    setEmailError(emailCheck.error);
    setPasswordError(passwordCheck.error);

    if (!emailCheck.valid || !passwordCheck.valid) {
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        await signUp(emailCheck.value, passwordCheck.value);
        navigate('/verify-email', { replace: true });
      } else {
        await logIn(emailCheck.value, passwordCheck.value);
        navigate('/', { replace: true });
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error, mode));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setEmailError(null);
    setPasswordError(null);
    setFormError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(getAuthErrorMessage(error, 'google'));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleGitHubSignIn = async () => {
    if (busy) return;
    setEmailError(null);
    setPasswordError(null);
    setFormError(null);
    setGithubSubmitting(true);
    try {
      await signInWithGitHub();
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(getAuthErrorMessage(error, 'github'));
    } finally {
      setGithubSubmitting(false);
    }
  };

  const clearErrorsOnSwitch = () => {
    setEmailError(null);
    setPasswordError(null);
    setFormError(null);
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      {/* Left calm editorial brand panel on desktop */}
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
            Keep every list clear, private, and ready wherever you sign in.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#5A6472]">
            Create focused lists, track what is still open, and check off tasks across your
            phone and desktop with your own account.
          </p>

          {/* Subtle geometric checklist motif (non-interactive visual accent) */}
          <div className="mt-10 border-t border-[#E4E7EC] pt-6" aria-hidden="true">
            <div className="space-y-3.5 text-sm">
              <div className="flex items-center gap-3 text-[#14181F]">
                <span className="h-4 w-4 rounded border border-[#C6CDD7] bg-white" />
                <span>Organize tasks into separate lists</span>
              </div>
              <div className="flex items-center gap-3 text-[#14181F]">
                <span className="h-4 w-4 rounded border border-[#C6CDD7] bg-white" />
                <span>See how many items are still open</span>
              </div>
              <div className="flex items-center gap-3 text-[#8A93A1]">
                <span className="flex h-4 w-4 items-center justify-center rounded bg-[#2255D6] text-white">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                <span className="line-through">Private to your account on every device</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#8A93A1]">Available on phone and desktop</p>
      </aside>

      {/* Right authentication form panel */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-[400px]">
          {/* Mobile brand mark */}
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
            {isSignup ? 'Create your account' : 'Log in to NEXORA Marklist'}
          </h1>
          <p className="mt-2 text-sm text-[#5A6472]">
            {isSignup
              ? 'Sign up with Google, GitHub, or your email and password to start organizing your lists.'
              : 'Sign in with Google, GitHub, or your email and password to access your lists.'}
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-4 py-3 text-sm text-[#9B1C1C]"
            >
              {formError}
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[#D4D9E1] bg-white px-4 py-2.5 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap"
            >
              {googleSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#5A6472]" aria-hidden="true" />
              ) : (
                <GoogleIcon />
              )}
              {googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={() => void handleGitHubSignIn()}
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[#D4D9E1] bg-white px-4 py-2.5 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap"
            >
              {githubSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#5A6472]" aria-hidden="true" />
              ) : (
                <GitHubIcon />
              )}
              {githubSubmitting ? 'Connecting to GitHub...' : 'Continue with GitHub'}
            </button>
          </div>

          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-[#E4E7EC]" />
            <span className="text-xs font-medium text-[#8A93A1]">or</span>
            <span className="h-px flex-1 bg-[#E4E7EC]" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-[#14181F]"
              >
                Email address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                  if (formError) setFormError(null);
                }}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'auth-email-error' : undefined}
                placeholder="you@example.com"
                disabled={busy}
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-[15px] text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
                  emailError
                    ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                    : 'border-[#D4D9E1] hover:border-[#B5BECB]'
                }`}
              />
              {emailError && (
                <p id="auth-email-error" className="mt-1.5 text-sm text-[#B42318]">
                  {emailError}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-[#14181F]"
                >
                  Password
                </label>
                {!isSignup && (
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-[#2255D6] underline-offset-4 hover:underline whitespace-nowrap"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (formError) setFormError(null);
                  }}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={
                    passwordError
                      ? 'auth-password-error'
                      : isSignup
                        ? 'auth-password-hint'
                        : undefined
                  }
                  placeholder={isSignup ? 'At least 6 characters' : 'Enter your password'}
                  disabled={busy}
                  className={`block w-full rounded-lg border bg-white py-2.5 pr-11 pl-3.5 text-[15px] text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
                    passwordError
                      ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                      : 'border-[#D4D9E1] hover:border-[#B5BECB]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-[#5A6472] transition-colors hover:text-[#14181F]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordError ? (
                <p id="auth-password-error" className="mt-1.5 text-sm text-[#B42318]">
                  {passwordError}
                </p>
              ) : isSignup ? (
                <p id="auth-password-hint" className="mt-1.5 text-xs text-[#5A6472]">
                  Use at least 6 characters.
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap"
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isSignup
                ? submitting
                  ? 'Creating account...'
                  : 'Create account'
                : submitting
                  ? 'Logging in...'
                  : 'Log in'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-[#5A6472]">
            {isSignup ? 'Already have an account? ' : 'New to NEXORA Marklist? '}
            <Link
              to={isSignup ? '/login' : '/signup'}
              onClick={clearErrorsOnSwitch}
              className="font-medium text-[#2255D6] underline-offset-4 hover:underline whitespace-nowrap"
            >
              {isSignup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
