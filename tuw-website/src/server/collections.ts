import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { PRODUCTS_TAG } from '@tuw/heart/modules/catalog';
import type { Collection, Product } from '@storefront/lib/types';
import { getCatalog } from './catalog';

export const collectionTag = (slug: string) => `collection:${slug}`;

export interface CollectionPage {
  collection: Collection;
  products: Product[];
}

export async function getCollections(): Promise<Collection[]> {
  'use cache';
  cacheTag(PRODUCTS_TAG);
  cacheLife('hours');
  const { collections } = await getCatalog();
  return collections;
}

export async function getCollectionPage(slug: string): Promise<CollectionPage | null> {
  'use cache';
  cacheTag(PRODUCTS_TAG, collectionTag(slug));
  cacheLife('hours');
  const { collections, products } = await getCatalog();
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) return null;
  const byId = new Map(products.map((p) => [p.id, p]));
  return {
    collection,
    products: collection.productIds.flatMap((id) => {
      const product = byId.get(id);
      return product ? [product] : [];
    }),
  };
}
