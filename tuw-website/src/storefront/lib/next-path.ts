'use client';

import { useEffect, useState } from 'react';

export const DEFAULT_NEXT = '/account';

export function sanitizeNext(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/')) return null;
  if (raw.startsWith('//') || raw.startsWith('/\\')) return null;
  return raw;
}

export function readNextPath(fallback: string = DEFAULT_NEXT): string {
  if (typeof window === 'undefined') return fallback;
  return sanitizeNext(new URLSearchParams(window.location.search).get('next')) ?? fallback;
}

export function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

export function useNextParam(): string | null {
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => {
    setNext(sanitizeNext(new URLSearchParams(window.location.search).get('next')));
  }, []);
  return next;
}
