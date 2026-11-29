'use client';

import React from 'react';
import { StoreProvider, useStore, type NavCatalog } from '@storefront/mocks/store';
import { SessionProvider, type SessionSummary } from '@storefront/lib/session';
import { SiteSettingsProvider, useSiteSettings } from '@storefront/lib/site-settings';
import { AnalyticsProvider } from '@storefront/lib/analytics';
import type { PublicSettings } from '@/server/settings';
import type { Navigation } from '@/server/nav';

function AnalyticsBridge({ children }: { children: React.ReactNode }) {
  const { cartId } = useStore();
  const { analyticsEnabled } = useSiteSettings();
  return <AnalyticsProvider cartId={cartId} enabled={analyticsEnabled}>{children}</AnalyticsProvider>;
}

export function Providers({ children, session, settings, catalog, nav }: { children: React.ReactNode; session: Promise<SessionSummary | null>; settings: PublicSettings; catalog: NavCatalog; nav: Navigation }) {
  return (
    <SiteSettingsProvider settings={settings}>
      <SessionProvider session={session}>
        <StoreProvider catalog={catalog} nav={nav} session={session}>
          <AnalyticsBridge>{children}</AnalyticsBridge>
        </StoreProvider>
      </SessionProvider>
    </SiteSettingsProvider>
  );
}
