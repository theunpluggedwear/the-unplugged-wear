'use server';

import { z } from 'zod';
import * as catalog from '@tuw/heart/modules/catalog';
import * as inventory from '@tuw/heart/modules/inventory';
import { catalogSchemas as s } from '@tuw/heart/modules/catalog';
import { guards } from './session';
import { cachedReviews, cachedSearch } from './catalog';


export const suggestAction = guards.action({ access: 'public', input: s.searchQuery }, async ({ input }) => {
  const term = catalog.normalizeTerm(input.q);
  return term.length < 2 ? [] : (await cachedSearch(term)).ids.slice(0, 6);
});

export const getReviewsAction = guards.action({ access: 'public', input: z.object({ productId: z.string().uuid() }) }, async ({ input, ctx }) => ({
  summary: await cachedReviews(input.productId),
  signedIn: Boolean(ctx.user),
  ...(ctx.user ? await catalog.myReviewState(ctx.user.id, input.productId) : { canReview: false, mine: null }),
}));

export const notifyMeAction = guards.action({ access: 'public', input: inventory.inventorySchemas.backInStock }, async ({ input, ctx }) => {
  const variantId = await catalog.findVariantId(input.productId, input.color, input.size);
  await inventory.requestBackInStock({ productId: input.productId, variantId, email: input.email, userId: ctx.user?.id ?? null });
  return { ok: true };
});

export const submitReviewAction = guards.action({ access: 'customer', input: s.reviewSubmit }, async ({ input, ctx }) => {
  await catalog.submitReview(ctx.user!.id, input);
  return { ok: true };
});
