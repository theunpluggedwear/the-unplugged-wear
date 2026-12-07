import { notFound, permanentRedirect } from 'next/navigation';
import { getCatalog } from '@/server/catalog';
import type { Product } from '@storefront/lib/types';

type Resolved =
  | { kind: 'product'; product: Product; canonicalPath: string | null }
  | { kind: 'gift_card' }
  | null;

export async function resolveProductSlug(slug: string): Promise<Resolved> {
  const key = slug.toLowerCase();
  const { products, giftCards } = await getCatalog();
  const bySlug = (p: Product) => p.slug.toLowerCase() === key;
  const byAlias = (p: Product) => p.aliases?.some((alias) => alias.toLowerCase() === key) ?? false;

  const product = products.find(bySlug) ?? products.find(byAlias);
  if (product) {
    return { kind: 'product', product, canonicalPath: product.slug === slug ? null : `/products/${product.slug}` };
  }
  if (giftCards.some((g) => bySlug(g) || byAlias(g))) return { kind: 'gift_card' };
  return null;
}

export async function productForPage(slug: string): Promise<Product> {
  const resolved = await resolveProductSlug(slug);
  if (!resolved) notFound();
  if (resolved.kind === 'gift_card') permanentRedirect('/gift-cards');
  if (resolved.canonicalPath) permanentRedirect(resolved.canonicalPath);
  return resolved.product;
}
