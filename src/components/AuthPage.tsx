import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAuthErrorMessage } from '../utils/authErrors';
import { validateEmail, validatePassword } from '../utils/todoRules';

interface AuthPageProps {
  mode: 'login' | 'signup';
}

export function AuthPage({ mode }: AuthPageProps) {
  const { signUp, logIn } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === 'signup';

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
      } else {
        await logIn(emailCheck.value, passwordCheck.value);
      }
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(getAuthErrorMessage(error, mode));
    } finally {
      setSubmitting(false);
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
        aria-label="About Marklist"
      >
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2255D6] text-white"
            aria-hidden="true"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#14181F] whitespace-nowrap">
            Marklist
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
              Marklist
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#14181F] sm:text-[28px]">
            {isSignup ? 'Create your account' : 'Log in to Marklist'}
          </h1>
          <p className="mt-2 text-sm text-[#5A6472]">
            {isSignup
              ? 'Sign up with your email and a password to start organizing your lists.'
              : 'Enter your email and password to access your lists.'}
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-4 py-3 text-sm text-[#9B1C1C]"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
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
                disabled={submitting}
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
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-[#14181F]"
              >
                Password
              </label>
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
                  disabled={submitting}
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
              disabled={submitting}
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
            {isSignup ? 'Already have an account? ' : 'New to Marklist? '}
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
