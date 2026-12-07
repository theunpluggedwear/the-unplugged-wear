'use client';

import { useCallback, useRef, useSyncExternalStore } from 'react';
import type { ProductSize } from './types';

const published = new Map<string, ProductSize[]>();
const listeners = new Map<string, Set<() => void>>();

export function publishStock(slug: string, sizes: ProductSize[]): void {
  published.set(slug, sizes);
  listeners.get(slug)?.forEach((listener) => listener());
}

function subscribe(slug: string, listener: () => void): () => void {
  let set = listeners.get(slug);
  if (!set) {
    set = new Set();
    listeners.set(slug, set);
  }
  set.add(listener);
  return () => {
    set!.delete(listener);
    if (set!.size === 0) listeners.delete(slug);
  };
}

export function useLiveSizes(slug: string, fallback: ProductSize[]): ProductSize[] {
  const pinned = useRef<{ slug: string; sizes: ProductSize[] }>({ slug, sizes: fallback });
  if (pinned.current.slug !== slug) {
    pinned.current = { slug, sizes: fallback };
  }
  const stableFallback = pinned.current.sizes;

  const subscribeToSlug = useCallback((listener: () => void) => subscribe(slug, listener), [slug]);
  const getSnapshot = useCallback(() => published.get(slug) ?? stableFallback, [slug, stableFallback]);
  const getServerSnapshot = useCallback(() => stableFallback, [stableFallback]);

  return useSyncExternalStore(subscribeToSlug, getSnapshot, getServerSnapshot);
}
