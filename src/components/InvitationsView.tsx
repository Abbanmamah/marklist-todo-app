import { useState, type FormEvent } from 'react';
import { Check, Loader2, Mail, X } from 'lucide-react';
import type { Invitation } from '../types';
import { validateEmail } from '../utils/todoRules';
import { RoleBadge } from './RoleBadge';

interface InvitationsViewProps {
  invitations: Invitation[];
  loading: boolean;
  error: string | null;
  hasEmail: boolean;
  onRequestEmailUpdate: (email: string) => Promise<void>;
  onAccept: (invitation: Invitation) => Promise<void>;
  onDecline: (invitation: Invitation) => Promise<void>;
}

export function InvitationsView({
  invitations,
  loading,
  error,
  hasEmail,
  onRequestEmailUpdate,
  onAccept,
  onDecline,
}: InvitationsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'accept' | 'decline' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);

  const handleAddEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (emailSaving) return;
    setEmailSuccess(null);
    const check = validateEmail(newEmail);
    if (!check.valid) {
      setEmailError(check.error);
      return;
    }
    setEmailSaving(true);
    setEmailError(null);
    try {
      await onRequestEmailUpdate(check.value);
      setEmailSuccess(
        `Verification link sent to ${check.value}. Open it to confirm your email, then refresh this page to see invitations.`
      );
      setNewEmail('');
    } catch (err) {
      setEmailError(
        err instanceof Error
          ? err.message
          : 'Could not send a verification link to that email right now. Please try again.'
      );
    } finally {
      setEmailSaving(false);
    }
  };

  const handleAccept = async (inv: Invitation) => {
    if (busyId) return;
    setBusyId(inv.id);
    setBusyAction('accept');
    setActionError(null);
    try {
      await onAccept(inv);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not accept this invitation. Please try again.'
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const handleDecline = async (inv: Invitation) => {
    if (busyId) return;
    setBusyId(inv.id);
    setBusyAction('decline');
    setActionError(null);
    try {
      await onDecline(inv);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not decline this invitation. Please try again.'
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  return (
    <section aria-label="Invitations">
      <header className="border-b border-[#E4E7EC] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#14181F] sm:text-[28px]">
          Invitations
        </h1>
        <p className="mt-1.5 text-sm text-[#5A6472]">
          Pending invitations sent to your account email. Accept to join a shared list.
        </p>
      </header>

      {(error || actionError) && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-4 py-3 text-sm text-[#9B1C1C]"
        >
          {actionError || error}
        </div>
      )}

      <div className="mt-6">
        {!hasEmail ? (
          <div
            data-missing-email-prompt="true"
            className="rounded-xl border border-[#C7D7FE] bg-[#F5F8FF] p-5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#2255D6] ring-1 ring-[#C7D7FE]"
                aria-hidden="true"
              >
                <Mail className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold text-[#14181F]">
                  Add an email address for invitations
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#273142]">
                  Your account does not have an email address attached (for example, if your GitHub
                  email is kept private). Add one below so people can invite you to shared lists by
                  email, or share a primary email on GitHub and sign in again.
                </p>

                <form onSubmit={handleAddEmail} noValidate className="mt-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <label htmlFor="invite-profile-email" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="invite-profile-email"
                      type="email"
                      value={newEmail}
                      disabled={emailSaving}
                      onChange={(e) => {
                        setNewEmail(e.target.value);
                        if (emailError) setEmailError(null);
                        if (emailSuccess) setEmailSuccess(null);
                      }}
                      placeholder="you@example.com"
                      aria-invalid={Boolean(emailError)}
                      className={`min-h-[42px] min-w-0 flex-1 rounded-lg border bg-white px-3.5 py-2 text-sm text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
                        emailError
                          ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                          : 'border-[#D4D9E1] hover:border-[#B5BECB]'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={emailSaving}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap"
                    >
                      {emailSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      {emailSaving ? 'Sending...' : 'Add email'}
                    </button>
                  </div>

                  {emailError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-3.5 py-2 text-sm text-[#9B1C1C]"
                    >
                      {emailError}
                    </p>
                  )}
                  {emailSuccess && (
                    <p
                      role="status"
                      className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-sm text-[#166534]"
                    >
                      {emailSuccess}
                    </p>
                  )}
                </form>
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="space-y-3" role="status" aria-live="polite">
            {[0, 1].map((idx) => (
              <div key={idx} className="h-24 animate-pulse rounded-xl bg-[#F6F7F9]" />
            ))}
            <span className="sr-only">Loading invitations...</span>
          </div>
        ) : invitations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4D9E1] bg-[#FAFBFD] px-6 py-12 text-center">
            <span
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#2255D6]"
              aria-hidden="true"
            >
              <Mail className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[15px] font-medium text-[#14181F]">No pending invitations</p>
            <p className="mt-1 text-sm text-[#5A6472]">
              When someone shares a list with your email address, it will show up here.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {invitations.map((inv) => {
              const isBusy = busyId === inv.id;
              return (
                <li
                  key={inv.id}
                  data-invitation-id={inv.id}
                  className="flex flex-col gap-4 rounded-xl border border-[#E4E7EC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold text-[#14181F]">
                        {inv.listName}
                      </h2>
                      <RoleBadge role={inv.role} compact />
                    </div>
                    <p className="mt-1 text-sm text-[#5A6472]">
                      Invited by{' '}
                      <span className="font-medium text-[#14181F]">
                        {inv.ownerName ? `${inv.ownerName} (${inv.ownerEmail})` : inv.ownerEmail}
                      </span>{' '}
                      · {inv.role === 'editor' ? 'Can work on items' : 'View only'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDecline(inv)}
                      disabled={Boolean(busyId)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D4D9E1] bg-white px-3.5 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#F6F7F9] disabled:opacity-50 whitespace-nowrap sm:flex-initial"
                    >
                      {isBusy && busyAction === 'decline' ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <X className="h-4 w-4" aria-hidden="true" />
                      )}
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAccept(inv)}
                      disabled={Boolean(busyId)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap sm:flex-initial"
                    >
                      {isBusy && busyAction === 'accept' ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      )}
                      Accept
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
