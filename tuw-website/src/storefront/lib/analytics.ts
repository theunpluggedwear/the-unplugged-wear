'use client';

import { createContext, createElement, Suspense, useContext, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { beacon } from './analytics-core.ts';
import type { AnalyticsApi } from './analytics-core.ts';

export * from './analytics-core.ts';

const AnalyticsContext = createContext<AnalyticsApi | null>(null);

export function useAnalytics(): AnalyticsApi {
  return useContext(AnalyticsContext) ?? beacon;
}

function deviceHint(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  const ua = typeof navigator !== 'undefined' && navigator.userAgent
    ? navigator.userAgent.slice(0, 120)
    : '';
  return { ua, mobile: window.innerWidth < 640 };
}

function AnalyticsPageViews() {
  const pathname = usePathname();
  const api = useAnalytics();
  const lastPage = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || !pathname || lastPage.current === pathname) return;
    lastPage.current = pathname;
    api.emitPageView(pathname, document.referrer, { device: deviceHint() });
  }, [pathname, api]);
  return null;
}

export function AnalyticsProvider({ children, cartId = null }: { children: ReactNode; cartId?: string | null }) {
  const api = useMemo(() => beacon, []);
  useEffect(() => {
    api.start();
    return () => api.stop();
  }, [api]);
  useEffect(() => {
    api.setCartId(cartId);
  }, [api, cartId]);
  return createElement(
    AnalyticsContext.Provider,
    { value: api },
    createElement(Suspense, { fallback: null }, createElement(AnalyticsPageViews)),
    children,
  );
}
