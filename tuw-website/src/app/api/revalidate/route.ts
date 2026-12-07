import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { PRODUCTS_TAG, REVIEWS_TAG } from '@tuw/heart/modules/catalog';
import { CMS_TAGS, FAQ_TAG } from '@tuw/heart/modules/content';
import { BLOG_TAG } from '@tuw/heart/modules/marketing';
import { SETTINGS_TAG } from '@tuw/heart/modules/settings';
import { NAV_TAG } from '@/server/nav';
import { guards } from '@/server/session';

const TAGS = [
  SETTINGS_TAG,
  PRODUCTS_TAG,
  NAV_TAG,
  FAQ_TAG,
  REVIEWS_TAG,
  BLOG_TAG,
  ...Object.values(CMS_TAGS),
];
const ALLOWED: ReadonlySet<string> = new Set(TAGS);
const IMMEDIATE: ReadonlySet<string> = new Set([SETTINGS_TAG, PRODUCTS_TAG, CMS_TAGS.nav]);

export const POST = guards.route(
  {
    secret: { header: 'x-revalidate-secret', env: 'REVALIDATE_SECRET' },
    input: z.object({
      tags: z
        .array(z.string().refine((tag) => ALLOWED.has(tag), { message: `Unknown cache tag (allowed: ${TAGS.join(', ')})` }))
        .min(1)
        .max(TAGS.length),
    }),
  },
  async ({ input }) => {
    const tags = [...new Set(input.tags)];
    for (const tag of tags) revalidateTag(tag, IMMEDIATE.has(tag) ? { expire: 0 } : 'max');
    return { revalidated: tags };
  },
);
