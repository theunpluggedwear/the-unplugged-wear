import type { MetadataRoute } from 'next';
import { getPostBySlug } from '@tuw/heart/modules/marketing';
import { getCatalog } from '@/server/catalog';
import { getCollections } from '@/server/collections';
import { cmsPosts } from '@/server/cms';
import { buildSitemapEntries, getSiteOrigin } from '@storefront/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const [{ products }, collections] = await Promise.all([getCatalog(), getCollections()]);
  const posts: Array<{ slug: string; updatedAt: string }> = [];
  let page = 1;
  let total = Number.POSITIVE_INFINITY;
  while (posts.length < total && page <= 10) {
    const result = await cmsPosts({ page, perPage: 100 });
    total = result.total;
    posts.push(...result.rows);
    if (result.rows.length === 0) break;
    page += 1;
  }
  const indexablePosts: Array<{ slug: string; updatedAt: string }> = [];
  for (const post of posts) {
    const detail = await getPostBySlug(post.slug).catch(() => null);
    const record = detail?.post;
    if (!record || record.noindex) continue;
    if (record.canonicalUrl && record.canonicalUrl !== `${origin}/journal/${post.slug}`) continue;
    indexablePosts.push(post);
  }
  return buildSitemapEntries({ origin, products, collections, posts: indexablePosts });
}
