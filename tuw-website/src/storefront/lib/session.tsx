'use client';

import { createContext, use, useCallback, useContext, type ReactNode } from 'react';
import { logoutAction } from '@/server/auth-actions';

export interface SessionSummary {
  name: string;
  email: string;
}

const SessionContext = createContext<Promise<SessionSummary | null> | null>(null);

export function SessionProvider({ session, children }: { session: Promise<SessionSummary | null>; children: ReactNode }) {
  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession() {
  const promise = useContext(SessionContext);
  const session = promise ? use(promise) : null;
  const signOut = useCallback(async (): Promise<boolean> => {
    try {
      const result = await logoutAction({});
      if (!result.ok) return false;
    } catch {
      return false;
    }
    window.location.replace('/');
    return true;
  }, []);
  return { session, ready: true as const, signOut };
}
