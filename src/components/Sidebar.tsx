import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, HelpCircle, Loader2, LogOut, Mail, Plus, X } from 'lucide-react';
import type { TodoList } from '../types';
import { formatOpenLabel } from '../utils/todoRules';
import { RoleBadge } from './RoleBadge';

interface SidebarProps {
  ownedLists: TodoList[];
  sharedLists: TodoList[];
  listsLoading: boolean;
  activeListId: string | null;
  invitationsActive: boolean;
  pendingInviteCount: number;
  openCounts: Record<string, number | undefined>;
  userName: string | null;
  userEmail: string;
  userPhotoUrl?: string | null;
  userInitials?: string;
  mobileOpen: boolean;
  loggingOut: boolean;
  onCloseMobile: () => void;
  onOpenCreate: () => void;
  onOpenHelp: () => void;
  onLogOut: () => Promise<void>;
}

export function Sidebar({
  ownedLists,
  sharedLists,
  listsLoading,
  activeListId,
  invitationsActive,
  pendingInviteCount,
  openCounts,
  userName,
  userEmail,
  userPhotoUrl = null,
  userInitials = 'U',
  mobileOpen,
  loggingOut,
  onCloseMobile,
  onOpenCreate,
  onOpenHelp,
  onLogOut,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userPhotoUrl]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const content = (
    <div className="flex h-full flex-col bg-[#F6F7F9]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2255D6] text-white"
            aria-hidden="true"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <span className="font-display text-[17px] font-bold tracking-tight text-[#14181F]">
            NEXORA Marklist
          </span>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close lists menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#E9ECEF] hover:text-[#14181F] md:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary create action */}
      <div className="px-4 pb-3">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenCreate();
          }}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New list
        </button>
      </div>

      {/* Lists & Invitations navigation */}
      <nav aria-label="Lists navigation" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {/* Invitations link */}
        <div className="mb-4">
          <Link
            to="/invitations"
            onClick={onCloseMobile}
            aria-current={invitationsActive ? 'page' : undefined}
            className={`flex min-h-[40px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
              invitationsActive
                ? 'bg-[#EEF2FC] font-medium text-[#1B44B0]'
                : 'text-[#14181F] hover:bg-[#ECEFF3]'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Mail className="h-4 w-4 shrink-0 text-[#5A6472]" aria-hidden="true" />
              Invitations
            </span>
            {pendingInviteCount > 0 && (
              <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#2255D6] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white tabular-nums">
                {pendingInviteCount}
              </span>
            )}
          </Link>
        </div>

        {/* Owned lists */}
        <div>
          <p className="px-2 pb-2 text-xs font-medium text-[#5A6472]">Your lists</p>

          {listsLoading ? (
            <div className="space-y-1.5 px-1" aria-label="Loading lists">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-10 animate-pulse rounded-lg bg-[#E9ECEF]"
                />
              ))}
            </div>
          ) : ownedLists.length === 0 ? (
            <p className="px-2 py-2 text-sm text-[#5A6472]">
              No lists yet. Create one to get started.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {ownedLists.map((list) => {
                const isActive = !invitationsActive && list.id === activeListId;
                const openCount = openCounts[list.id];
                return (
                  <li key={list.id}>
                    <Link
                      to={`/lists/${list.id}`}
                      onClick={onCloseMobile}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-[#EEF2FC] font-medium text-[#1B44B0]'
                          : 'text-[#14181F] hover:bg-[#ECEFF3]'
                      }`}
                    >
                      <span className="truncate">{list.name}</span>
                      <span
                        className={`shrink-0 text-xs tabular-nums whitespace-nowrap ${
                          isActive ? 'text-[#2255D6]' : 'text-[#5A6472]'
                        }`}
                      >
                        {typeof openCount === 'number' ? formatOpenLabel(openCount) : '—'}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Shared with you */}
        {sharedLists.length > 0 && (
          <div className="mt-5">
            <p className="px-2 pb-2 text-xs font-medium text-[#5A6472]">Shared with you</p>
            <ul className="space-y-0.5">
              {sharedLists.map((list) => {
                const isActive = !invitationsActive && list.id === activeListId;
                const openCount = openCounts[list.id];
                return (
                  <li key={`${list.ownerId}:${list.id}`}>
                    <Link
                      to={`/lists/${list.id}`}
                      onClick={onCloseMobile}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[44px] flex-col justify-center gap-1 rounded-lg px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-[#EEF2FC] font-medium text-[#1B44B0]'
                          : 'text-[#14181F] hover:bg-[#ECEFF3]'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate">{list.name}</span>
                        <span
                          className={`shrink-0 text-xs tabular-nums whitespace-nowrap ${
                            isActive ? 'text-[#2255D6]' : 'text-[#5A6472]'
                          }`}
                        >
                          {typeof openCount === 'number' ? formatOpenLabel(openCount) : '—'}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <RoleBadge role={list.myRole} compact />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      {/* Help & account footer */}
      <div className="border-t border-[#E4E7EC] px-4 py-3.5">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenHelp();
          }}
          className="mb-3 flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#5A6472] transition-colors hover:bg-[#ECEFF3] hover:text-[#14181F] whitespace-nowrap"
        >
          <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          How it works
        </button>
        <div className="flex items-center gap-2.5 min-w-0" data-current-user="true">
          {userPhotoUrl && !avatarFailed ? (
            <img
              src={userPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-8 w-8 shrink-0 rounded-full border border-[#E4E7EC] object-cover"
            />
          ) : (
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF2FC] text-xs font-semibold text-[#1B44B0] ring-1 ring-[#C7D7FE]"
              aria-hidden="true"
            >
              {userInitials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            {userName ? (
              <>
                <p
                  className="truncate text-sm font-medium text-[#14181F]"
                  title={userName}
                >
                  {userName}
                </p>
                {userEmail && (
                  <p
                    className="truncate text-xs text-[#5A6472]"
                    title={userEmail}
                  >
                    {userEmail}
                  </p>
                )}
              </>
            ) : (
              <p
                className="truncate text-xs font-medium text-[#5A6472]"
                title={userEmail || 'Signed-in user'}
              >
                {userEmail || 'Signed-in user'}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onLogOut()}
          disabled={loggingOut}
          className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4D9E1] bg-white px-3 py-2 text-sm font-medium text-[#14181F] transition-colors hover:bg-[#ECEFF3] disabled:opacity-60 whitespace-nowrap"
        >
          {loggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          {loggingOut ? 'Logging out...' : 'Log out'}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden h-screen w-[268px] shrink-0 border-r border-[#E4E7EC] md:sticky md:top-0 md:block">
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Lists navigation"
        >
          <div
            className="fixed inset-0 bg-[#14181F]/40"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-[min(300px,85vw)] flex-col border-r border-[#E4E7EC] bg-[#F6F7F9] shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
