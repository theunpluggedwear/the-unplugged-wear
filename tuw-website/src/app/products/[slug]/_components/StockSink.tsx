'use client';

import { useEffect, useRef } from 'react';
import { publishStock } from '@storefront/lib/live-stock';
import type { ProductSize } from '@storefront/lib/types';

export default function StockSink({ slug, sizes }: { slug: string; sizes: ProductSize[] }) {
  const lastPublished = useRef<string | null>(null);
  useEffect(() => {
    const signature = `${slug}::${JSON.stringify(sizes)}`;
    if (lastPublished.current === signature) return;
    lastPublished.current = signature;
    publishStock(slug, sizes);
  }, [slug, sizes]);
  return null;
}
