'use server';

import * as cart from '@tuw/heart/modules/cart';
import { cartSchemas as s, type CartOwner } from '@tuw/heart/modules/cart';
import type { RequestContext } from '@tuw/heart/platform/guards';
import { z } from 'zod';
import { guards, session } from './session';
import '@tuw/heart/modules/personalization';
import { getSetting } from '@tuw/heart/modules/settings';
import { AppError } from '@tuw/heart/platform/errors';


const ownerOf = (ctx: Omit<RequestContext, 'requestId'>): CartOwner | null =>
  ctx.user ? { userId: ctx.user.id } : ctx.guestSessionId ? { sessionId: ctx.guestSessionId } : null;

export const getBagAction = guards.action({ access: 'public', input: z.object({}) }, async ({ ctx }) => {
  const owner = ownerOf(ctx);
  const [bag, wishlist] = await Promise.all([
    owner ? cart.getCart(owner) : Promise.resolve({ id: null, lines: [] } as cart.CartView),
    ctx.user ? cart.listWishlist(ctx.user.id) : Promise.resolve([] as string[]),
  ]);
  return { cartId: bag.id, lines: bag.lines, wishlist, signedIn: Boolean(ctx.user) };
});

export const addToBagAction = guards.action({ access: 'public', input: s.addLine }, async ({ input, ctx }) => {
  const owner: CartOwner = ctx.user ? { userId: ctx.user.id } : { sessionId: await session.ensureGuestId() };
  const view = await cart.addLine(owner, {
    productRef: input.productId,
    ...(input.color !== undefined ? { color: input.color } : {}),
    ...(input.size !== undefined ? { size: input.size } : {}),
    qty: input.qty,
    ...(input.personalization !== undefined ? {
      personalization: {
        ...(input.personalization.monogram !== undefined ? { monogram: input.personalization.monogram } : {}),
        ...(input.personalization.placement !== undefined ? { placement: input.personalization.placement } : {}),
        ...(input.personalization.recipientName !== undefined ? { recipientName: input.personalization.recipientName } : {}),
        ...(input.personalization.recipientEmail !== undefined ? { recipientEmail: input.personalization.recipientEmail } : {}),
        ...(input.personalization.message !== undefined ? { message: input.personalization.message } : {}),
      },
    } : {}),
    ...(input.previewImageUrl !== undefined ? { previewImageUrl: input.previewImageUrl } : {}),
  });
  return { cartId: view.id, lines: view.lines };
});

export const setBagQtyAction = guards.action({ access: 'guestOrCustomer', input: s.setQty }, async ({ input, ctx }) => {
  const view = await cart.setLineQty(ownerOf(ctx)!, input.lineId, input.qty);
  return { cartId: view.id, lines: view.lines };
});

export const changeBagVariantAction = guards.action({ access: 'guestOrCustomer', input: s.changeVariant }, async ({ input, ctx }) => {
  const view = await cart.changeLineVariant(ownerOf(ctx)!, input.lineId, { ...(input.color !== undefined ? { color: input.color } : {}), ...(input.size !== undefined ? { size: input.size } : {}) });
  return { cartId: view.id, lines: view.lines };
});

export const removeFromBagAction = guards.action({ access: 'guestOrCustomer', input: s.removeLines }, async ({ input, ctx }) => {
  const view = await cart.removeLines(ownerOf(ctx)!, input.lineIds);
  return { cartId: view.id, lines: view.lines };
});

export const clearBagAction = guards.action({ access: 'guestOrCustomer', input: z.object({}) }, async ({ ctx }) => {
  const view = await cart.clearCart(ownerOf(ctx)!);
  return { cartId: view.id, lines: view.lines };
});

export const setWishlistAction = guards.action({ access: 'customer', input: s.wishlistToggle }, async ({ input, ctx }) =>
  cart.setWishlisted(ctx.user!.id, input.productId, input.saved));

export const approveBagPreviewAction = guards.action({ access: 'guestOrCustomer', input: s.lineRef }, async ({ input, ctx }) => {
  if (!(await getSetting('features.personalization'))) throw new AppError('RULE_VIOLATION', 'Personalisation is not available.');
  const view = await cart.approvePreview(ownerOf(ctx)!, input.lineId);
  return { cartId: view.id, lines: view.lines };
});
