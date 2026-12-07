import 'server-only';
import { createAppSession } from '@tuw/heart/next/session';
import { createGuards } from '@tuw/heart/platform/guards';

export const session = createAppSession('storefront');
export const guards = createGuards({ resolveContext: session.resolveContext });

export interface SessionSummary {
  name: string;
  email: string;
}

export async function getSessionSummary(): Promise<SessionSummary | null> {
  const claims = await session.currentClaims();
  return claims ? { name: claims.name, email: claims.email } : null;
}
