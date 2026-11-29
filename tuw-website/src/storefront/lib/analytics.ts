'use client';

import { createContext, createElement, Suspense, useContext, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { beacon } from './analytics-core.ts';
import type { AnalyticsApi } from './analytics-core.ts';

export * from './analytics-core.ts';

const AnalyticsContext = createContext<AnalyticsApi | null>(null);

const noAnalytics: AnalyticsApi = {
  clientId: '',
  enqueue: () => undefined,
  flush: () => undefined,
  start: () => undefined,
  stop: () => undefined,
  reset: () => undefined,
  setCartId: () => undefined,
  emitPageView: () => undefined,
  emitProductView: () => undefined,
  emitCartEvent: () => undefined,
  emitSearch: () => undefined,
  pendingCount: 0,
};

export function useAnalytics(): AnalyticsApi {
  return useContext(AnalyticsContext) ?? noAnalytics;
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

export function AnalyticsProvider({ children, cartId = null, enabled = false }: { children: ReactNode; cartId?: string | null; enabled?: boolean }) {
  const api = useMemo(() => enabled ? beacon : noAnalytics, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    api.start();
    return () => api.stop();
  }, [api, enabled]);
  useEffect(() => {
    if (enabled) api.setCartId(cartId);
    else api.reset();
  }, [api, cartId, enabled]);
  return createElement(
    AnalyticsContext.Provider,
    { value: api },
    createElement(Suspense, { fallback: null }, createElement(AnalyticsPageViews)),
    children,
  );
}
