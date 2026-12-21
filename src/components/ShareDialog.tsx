import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, Loader2, Mail, Trash2, UserPlus, X } from 'lucide-react';
import type { Invitation, ListMember, MemberRole, TodoList } from '../types';
import { getRoleOptionLabel, LIMITS, validateInviteEmail } from '../utils/todoRules';
import { RoleBadge } from './RoleBadge';

interface ShareDialogProps {
  open: boolean;
  list: TodoList;
  ownerEmail: string;
  ownerName?: string | null;
  members: ListMember[];
  membersLoading: boolean;
  pendingInvites: Invitation[];
  onClose: () => void;
  onSendInvite: (email: string, role: MemberRole) => Promise<void>;
  onChangeMemberRole: (memberUid: string, nextRole: MemberRole) => Promise<void>;
  onRemoveMember: (member: ListMember) => Promise<void>;
  onRevokeInvite: (invite: Invitation) => Promise<void>;
}

export function ShareDialog({
  open,
  list,
  ownerEmail,
  ownerName = null,
  members,
  membersLoading,
  pendingInvites,
  onClose,
  onSendInvite,
  onChangeMemberRole,
  onRemoveMember,
  onRevokeInvite,
}: ShareDialogProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>('editor');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setInviteEmail('');
      setInviteRole('editor');
      setFormError(null);
      setFormSuccess(null);
      setActionError(null);
      const frame = requestAnimationFrame(() => emailInputRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [open, list.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !sending && !busyKey) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, sending, busyKey, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;

    setFormSuccess(null);
    setActionError(null);

    const check = validateInviteEmail(
      inviteEmail,
      ownerEmail,
      members.map((m) => m.email)
    );
    if (!check.valid) {
      setFormError(check.error);
      emailInputRef.current?.focus();
      return;
    }

    const alreadyPending = pendingInvites.some(
      (inv) => inv.inviteeEmail.toLowerCase() === check.value
    );
    if (alreadyPending) {
      setFormError('An invitation is already pending for this email address.');
      emailInputRef.current?.focus();
      return;
    }

    setSending(true);
    setFormError(null);
    try {
      await onSendInvite(check.value, inviteRole);
      setFormSuccess(`Invitation sent to ${check.value}.`);
      setInviteEmail('');
      emailInputRef.current?.focus();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not send invitation. Please try again.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleRoleChange = async (member: ListMember, nextRole: MemberRole) => {
    if (busyKey || nextRole === member.role) return;
    setBusyKey(`role:${member.uid}`);
    setActionError(null);
    setFormSuccess(null);
    try {
      await onChangeMemberRole(member.uid, nextRole);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not update member role. Please try again.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemove = async (member: ListMember) => {
    if (busyKey) return;
    setBusyKey(`remove:${member.uid}`);
    setActionError(null);
    setFormSuccess(null);
    try {
      await onRemoveMember(member);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not remove this member. Please try again.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevoke = async (invite: Invitation) => {
    if (busyKey) return;
    setBusyKey(`revoke:${invite.id}`);
    setActionError(null);
    setFormSuccess(null);
    try {
      await onRevokeInvite(invite);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not revoke this invitation. Please try again.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/40 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !sending && !busyKey) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl border border-[#E4E7EC] bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E7EC] px-6 py-5">
          <div className="min-w-0">
            <h2
              id="share-dialog-title"
              className="truncate text-lg font-semibold tracking-tight text-[#14181F]"
            >
              Share “{list.name}”
            </h2>
            <p className="mt-1 text-sm text-[#5A6472]">
              Invite people by email. They will see the invitation when they sign in.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending || Boolean(busyKey)}
            aria-label="Close share dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#F1F3F5] hover:text-[#14181F] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {!ownerEmail && (
            <div
              role="status"
              data-share-missing-email="true"
              className="rounded-lg border border-[#C7D7FE] bg-[#F5F8FF] px-3.5 py-2.5 text-sm text-[#273142]"
            >
              Your account has no email address attached (for example, if your GitHub email is
              private). Collaborators will see your display name, and you can add an email under
              Invitations to receive email-based invitations.
            </div>
          )}

          {/* Invite form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <label htmlFor="share-email-input" className="block text-sm font-medium text-[#14181F]">
              Invite by email
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                ref={emailInputRef}
                id="share-email-input"
                type="email"
                value={inviteEmail}
                maxLength={LIMITS.EMAIL_MAX}
                disabled={sending}
                onChange={(e) => {
                  setInviteEmail(e.target.value);
                  if (formError) setFormError(null);
                  if (formSuccess) setFormSuccess(null);
                }}
                placeholder="name@example.com"
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'share-invite-error' : undefined}
                className={`min-h-[42px] min-w-0 flex-1 rounded-lg border bg-white px-3.5 py-2 text-sm text-[#14181F] placeholder:text-[#8A93A1] transition-colors disabled:opacity-60 ${
                  formError
                    ? 'border-[#C81E1E] focus-visible:outline-[#C81E1E]'
                    : 'border-[#D4D9E1] hover:border-[#B5BECB]'
                }`}
              />
              <span className="relative inline-flex shrink-0 items-center">
                <select
                  aria-label="Invitation role"
                  value={inviteRole}
                  disabled={sending}
                  onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                  className="min-h-[42px] w-full cursor-pointer appearance-none rounded-lg border border-[#D4D9E1] bg-white py-2 pl-3 pr-8 text-sm font-medium text-[#14181F] transition-colors hover:border-[#B5BECB] disabled:opacity-60 sm:w-auto"
                >
                  <option value="editor">{getRoleOptionLabel('editor')}</option>
                  <option value="viewer">{getRoleOptionLabel('viewer')}</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 h-4 w-4 text-[#64748B]"
                />
              </span>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] disabled:opacity-70 whitespace-nowrap sm:w-auto"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              {sending ? 'Sending...' : 'Send invite'}
            </button>

            {formError && (
              <p
                id="share-invite-error"
                role="alert"
                className="rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-3.5 py-2 text-sm text-[#9B1C1C]"
              >
                {formError}
              </p>
            )}
            {formSuccess && (
              <p
                role="status"
                className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-sm text-[#166534]"
              >
                {formSuccess}
              </p>
            )}
          </form>

          {actionError && (
            <div
              role="alert"
              className="rounded-lg border border-[#F3C6C6] bg-[#FDF3F3] px-3.5 py-2.5 text-sm text-[#9B1C1C]"
            >
              {actionError}
            </div>
          )}

          {/* Current members */}
          <section aria-label="List members">
            <h3 className="mb-2 text-xs font-semibold text-[#5A6472]">
              People with access ({members.length + 1})
            </h3>
            <ul className="divide-y divide-[#EEF0F3] rounded-lg border border-[#E4E7EC]">
              {/* Owner row */}
              <li className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#14181F]">
                    {ownerName || ownerEmail || 'You'}
                  </p>
                  <p className="truncate text-xs text-[#5A6472]">
                    {ownerName && ownerEmail ? `${ownerEmail} · You` : 'You'}
                  </p>
                </div>
                <RoleBadge role="owner" />
              </li>

              {membersLoading ? (
                <li className="px-3.5 py-3 text-sm text-[#5A6472]">Loading members...</li>
              ) : (
                members.map((member) => {
                  const isBusy =
                    busyKey === `role:${member.uid}` || busyKey === `remove:${member.uid}`;
                  return (
                    <li
                      key={member.uid}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 sm:flex-nowrap"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#14181F]">
                          {member.displayName || member.email}
                        </p>
                        {member.displayName && (
                          <p className="truncate text-xs text-[#5A6472]">{member.email}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="relative inline-flex items-center">
                          <select
                            aria-label={`Role for ${member.email}`}
                            value={member.role}
                            disabled={isBusy}
                            onChange={(e) =>
                              void handleRoleChange(member, e.target.value as MemberRole)
                            }
                            className="cursor-pointer appearance-none rounded-md border border-[#D4D9E1] bg-white py-1 pl-2.5 pr-6 text-xs font-medium text-[#14181F] transition-colors hover:border-[#B5BECB] disabled:opacity-60"
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[#64748B]"
                          />
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleRemove(member)}
                          disabled={isBusy}
                          aria-label={`Remove ${member.email}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#FDF3F3] hover:text-[#C81E1E] disabled:opacity-40"
                        >
                          {busyKey === `remove:${member.uid}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </section>

          {/* Pending invitations */}
          <section aria-label="Pending invitations">
            <h3 className="mb-2 text-xs font-semibold text-[#5A6472]">
              Pending invitations ({pendingInvites.length})
            </h3>
            {pendingInvites.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#D4D9E1] bg-[#FAFBFD] px-3.5 py-3 text-sm text-[#5A6472]">
                No pending invitations for this list.
              </p>
            ) : (
              <ul className="divide-y divide-[#EEF0F3] rounded-lg border border-[#E4E7EC]">
                {pendingInvites.map((invite) => {
                  const isRevoking = busyKey === `revoke:${invite.id}`;
                  return (
                    <li
                      key={invite.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 sm:flex-nowrap"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <Mail className="h-4 w-4 shrink-0 text-[#8A93A1]" aria-hidden="true" />
                        <span className="truncate text-sm text-[#14181F]">
                          {invite.inviteeEmail}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <RoleBadge role={invite.role} compact />
                        <button
                          type="button"
                          onClick={() => void handleRevoke(invite)}
                          disabled={isRevoking || Boolean(busyKey)}
                          aria-label={`Revoke invitation for ${invite.inviteeEmail}`}
                          className="inline-flex min-h-[30px] items-center justify-center rounded-md border border-[#D4D9E1] bg-white px-2.5 py-1 text-xs font-medium text-[#B42318] transition-colors hover:border-[#F3C6C6] hover:bg-[#FDF3F3] disabled:opacity-50 whitespace-nowrap"
                        >
                          {isRevoking ? 'Revoking...' : 'Revoke'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
