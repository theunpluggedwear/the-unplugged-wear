import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { getCatalog } from '@/server/catalog';
import { productForPage, resolveProductSlug } from './_lib/resolve';

// Resolve the slug on the server before the page streams: unknown products
// return a real 404, old slugs and gift cards redirect (see _lib/resolve),
// and each piece gets its own title.

// Cache Components: prerender every published product (database, cached
// with the 'products' tag); new products render on demand.
export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: 'everyday-pullover-hoodie' }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolveProductSlug(slug);
  if (resolved?.kind !== 'product') return { title: 'Piece Not Found | The Unplugged Wear' };
  const { product } = resolved;
  const path = `/products/${product.slug}`;
  const description =
    product.description?.trim() || `${product.title} by The Unplugged Wear, printed to order in Tiruppur.`;
  return {
    title: `${product.title} | The Unplugged Wear`,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: product.title,
      description,
      url: path,
      siteName: 'The Unplugged Wear',
      type: 'website',
      ...(product.images[0] ? { images: [{ url: product.images[0].url, alt: product.images[0].alt }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title,
      description,
      ...(product.images[0] ? { images: [product.images[0].url] } : {}),
    },
  };
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await productForPage(slug);
  return children;
}
