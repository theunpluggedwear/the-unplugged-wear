import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { approvedReviews, getStorefrontCatalog, getStorefrontProductStock, searchProducts, PRODUCTS_TAG, REVIEWS_TAG, type ReviewSummary, type SearchResult } from '@tuw/heart/modules/catalog';
import type { Collection, Product, ProductSize, SizeChartData } from '@storefront/lib/types';
import '@tuw/heart/modules/personalization';

export interface Catalog {
  products: Product[];
  giftCards: Product[];
  collections: Collection[];
  sizeCharts: SizeChartData[];
}

export async function getCatalog(): Promise<Catalog> {
  'use cache';
  cacheTag(PRODUCTS_TAG);
  cacheLife('hours');
  const catalog = await getStorefrontCatalog();
  const products = catalog.products as unknown as Product[];
  return {
    products: products.filter((p) => p.productKind !== 'gift_card'),
    giftCards: products.filter((p) => p.productKind === 'gift_card'),
    collections: catalog.collections,
    sizeCharts: catalog.sizeCharts,
  };
}

export function toNavProduct(product: Product): Product {
  return {
    id: product.id,
    productId: product.productId,
    slug: product.slug,
    aliases: product.aliases,
    title: product.title,
    subtitle: product.subtitle,
    category: product.category,
    audience: product.audience,
    priceINR: product.priceINR,
    compareAtPriceINR: product.compareAtPriceINR,
    images: product.images,
    colors: product.colors,
    sizes: product.sizes,
    sizeChartId: product.sizeChartId,
    productType: product.productType,
    variantLabel: product.variantLabel,
    isNew: product.isNew,
    isBestseller: product.isBestseller,
    publicationStatus: product.publicationStatus,
    priceIsDraft: product.priceIsDraft,
  } as Product;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { products, giftCards } = await getCatalog();
  const all = [...products, ...giftCards];
  return all.find((p) => p.slug === slug) ?? all.find((p) => p.aliases?.includes(slug)) ?? null;
}

export async function getProductStock(productId: string | undefined): Promise<ProductSize[] | null> {
  if (!productId) return null;
  return (await getStorefrontProductStock(productId)) as ProductSize[] | null;
}

export async function cachedSearch(term: string): Promise<SearchResult> {
  'use cache';
  cacheTag(PRODUCTS_TAG);
  cacheLife('minutes');
  return searchProducts(term);
}

export async function cachedReviews(productId: string): Promise<ReviewSummary> {
  'use cache';
  cacheTag(REVIEWS_TAG);
  cacheLife('hours');
  return approvedReviews(productId);
}
