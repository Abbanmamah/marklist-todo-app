import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function SessionLoader() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[#F6F7F9] px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        <div
          className="h-7 w-7 animate-spin rounded-full border-2 border-[#E4E7EC] border-t-[#2255D6]"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-[#5A6472]">Restoring your session...</p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, authReady, isVerified } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return <SessionLoader />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isVerified) {
    return <Navigate to="/verify-email" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function VerifyEmailRoute({ children }: { children: ReactNode }) {
  const { user, authReady, isVerified } = useAuth();

  if (!authReady) {
    return <SessionLoader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (isVerified) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, authReady, isVerified } = useAuth();

  if (!authReady) {
    return <SessionLoader />;
  }

  if (user) {
    return <Navigate to={isVerified ? '/' : '/verify-email'} replace />;
  }

  return <>{children}</>;
}
