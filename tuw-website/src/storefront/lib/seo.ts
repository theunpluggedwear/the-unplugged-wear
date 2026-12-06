import type { Product } from './types.ts';
import { isPlaceholderImage } from './product.ts';

export const SITE_NAME = 'The Unplugged Wear';
export const DEFAULT_SITE_ORIGIN = 'https://www.theunpluggedwear.com';

export function getSiteOrigin(
  env: { APP_URL?: string; NODE_ENV?: string } = process.env,
): string {
  const raw = (env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return DEFAULT_SITE_ORIGIN;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return DEFAULT_SITE_ORIGIN;
  }
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (isLocal && env.NODE_ENV === 'production') return DEFAULT_SITE_ORIGIN;
  return url.origin;
}

export function absoluteUrl(path: string, origin: string = getSiteOrigin()): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export interface SitemapProductInput {
  slug: string;
  publicationStatus?: string;
}

export interface SitemapEntry {
  url: string;
  lastModified?: Date;
}

const STATIC_ROUTES = [
  '/',
  '/shop',
  '/collections',
  '/journal',
  '/about',
  '/about/sustainability',
  '/faq',
  '/contact',
  '/size-guide',
  '/policies',
  '/policies/shipping',
  '/policies/returns',
  '/policies/privacy',
  '/policies/terms',
] as const;

export function buildSitemapEntries(input: {
  origin: string;
  products: readonly SitemapProductInput[];
  collections: readonly { slug: string }[];
  posts: readonly { slug: string; updatedAt: string }[];
}): SitemapEntry[] {
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  const push = (path: string, lastModified?: string) => {
    const url = absoluteUrl(path, input.origin);
    if (seen.has(url)) return;
    seen.add(url);
    const date = lastModified ? new Date(lastModified) : undefined;
    entries.push(date && !Number.isNaN(date.getTime()) ? { url, lastModified: date } : { url });
  };
  for (const route of STATIC_ROUTES) push(route);
  for (const collection of input.collections) push(`/collections/${collection.slug}`);
  for (const product of input.products) {
    if (product.publicationStatus && product.publicationStatus !== 'published') continue;
    push(`/products/${product.slug}`);
  }
  for (const post of input.posts) push(`/journal/${post.slug}`, post.updatedAt);
  return entries;
}

export function productJsonLd(
  product: Product,
  categoryName: string,
  rating: { average: number; count: number } | null,
  origin: string = getSiteOrigin(),
) {
  const url = absoluteUrl(`/products/${product.slug}`, origin);
  const prices = [product.priceINR, ...product.sizes.map((s) => s.priceINR ?? product.priceINR)];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const availability =
    product.sizes.length === 0 || product.sizes.some((s) => s.inStock)
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';
  const images = product.images.filter((img) => !isPlaceholderImage(img.alt)).map((img) => absoluteUrl(img.url, origin));
  const description = product.description?.trim() ? product.description : undefined;

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      ...(description ? { description } : {}),
      url,
      ...(images.length ? { image: images } : {}),
      brand: { '@type': 'Brand', name: SITE_NAME },
      category: categoryName,
      offers:
        low === high
          ? {
              '@type': 'Offer',
              price: low.toFixed(2),
              priceCurrency: 'INR',
              availability,
              url,
              itemCondition: 'https://schema.org/NewCondition',
            }
          : {
              '@type': 'AggregateOffer',
              lowPrice: low.toFixed(2),
              highPrice: high.toFixed(2),
              offerCount: product.sizes.length,
              priceCurrency: 'INR',
              availability,
              url,
            },
      ...(rating
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: rating.average.toFixed(1),
              reviewCount: rating.count,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { name: 'Home', path: '/' },
        { name: 'Shop', path: '/shop' },
        { name: categoryName, path: `/shop?category=${product.category}` },
        { name: product.title, path: `/products/${product.slug}` },
      ].map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb.name,
        item: absoluteUrl(crumb.path, origin),
      })),
    },
  ];
}

export function articleJsonLd(
  post: {
    title: string;
    excerpt: string | null;
    slug: string;
    publishedAt: string | null;
    updatedAt: string;
    authorName: string;
    coverImageUrl: string | null;
  },
  origin: string = getSiteOrigin(),
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    ...(post.excerpt ? { description: post.excerpt } : {}),
    ...(post.coverImageUrl ? { image: [absoluteUrl(post.coverImageUrl, origin)] } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    dateModified: post.updatedAt,
    author: { '@type': 'Person', name: post.authorName },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: absoluteUrl('/icon.png', origin) },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(`/journal/${post.slug}`, origin) },
  };
}

export function organizationJsonLd(origin: string = getSiteOrigin()) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: `${origin}/`,
      logo: absoluteUrl('/icon.png', origin),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: `${origin}/`,
    },
  ];
}
