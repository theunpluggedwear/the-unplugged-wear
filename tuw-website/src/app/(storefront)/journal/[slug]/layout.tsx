import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { listPublished, getPostBySlug } from '@tuw/heart/modules/marketing';
import { articleJsonLd, getSiteOrigin, serializeJsonLd } from '@storefront/lib/seo';

export async function generateStaticParams() {
  const { rows } = await listPublished({ perPage: 100 });
  return rows.length ? rows.map((p) => ({ slug: p.slug })) : [{ slug: '__none__' }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { post } = await getPostBySlug(slug);
  if (!post) return { title: 'Article Not Found | The Unplugged Wear' };
  const path = `/journal/${post.slug}`;
  const description = post.seoDescription ?? post.excerpt ?? undefined;
  return {
    title: post.seoTitle ?? `${post.title} | The Unplugged Wear Journal`,
    description,
    alternates: { canonical: post.canonicalUrl || path },
    ...(post.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: post.title,
      description,
      url: path,
      siteName: 'The Unplugged Wear',
      type: 'article',
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      modifiedTime: post.updatedAt,
      images: post.coverImageUrl
        ? [{ url: post.coverImageUrl }]
        : [{ url: '/videos/posters/hero-gate-1600.webp', width: 1600, height: 800, alt: post.title }],
    },
  };
}

export default async function JournalArticleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { post } = await getPostBySlug(slug);
  if (!post) notFound();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd(post, getSiteOrigin())) }}
      />
      {children}
    </>
  );
}
