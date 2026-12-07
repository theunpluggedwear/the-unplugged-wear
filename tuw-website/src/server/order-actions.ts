'use server';

import * as cart from '@tuw/heart/modules/cart';
import * as orders from '@tuw/heart/modules/orders';
import { orderSchemas as s } from '@tuw/heart/modules/orders';
import { z } from 'zod';
import { hitRateLimit } from '@tuw/heart/platform/ratelimit';
import { guards, session } from './session';


export const placeOrderAction = guards.action({ access: 'customer', input: s.placeOrder }, async ({ input, ctx }) => {
  const buyer: orders.Buyer = { userId: ctx.user!.id, email: ctx.user!.email };
  const placed = await orders.placeOrder(buyer, input);
  return { orderNumber: placed.orderNumber, receipt: placed.receipt, totals: placed.totals, cancellableUntil: placed.cancellableUntil };
});

export const previewDiscountAction = guards.action({ access: 'public', input: s.discountPreview }, async ({ input, ctx }) => {
  const owner: cart.CartOwner | null = ctx.user ? { userId: ctx.user.id } : ctx.guestSessionId ? { sessionId: ctx.guestSessionId } : null;
  const bag = owner ? await cart.getCart(owner) : { lines: [] };
  if (bag.lines.length && await orders.isQaDemoCart(bag.lines)) {
    const code = input.code.trim().toUpperCase();
    return { code, discountPaise: 0, rule: { type: 'fixed' as const, paise: 0 }, minOrderPaise: null };
  }
  const subtotal = bag.lines.reduce((n, l) => n + l.unitPaise * l.qty, 0);
  return orders.previewDiscount(input.code, subtotal);
});

export const getOrderAction = guards.action({ access: 'public', input: s.receiptRef }, async ({ input, ctx }) =>
  orders.getOrderForViewer(input.orderNumber, { userId: ctx.user?.id ?? null, ...(input.receipt !== undefined ? { receipt: input.receipt } : {}) }));

export const myOrdersAction = guards.action({ access: 'customer', input: z.object({}) }, async ({ ctx }) => orders.listMyOrders(ctx.user!.id));

export const cancelOrderAction = guards.action({ access: 'customer', input: s.orderRef }, async ({ input, ctx }) => {
  const result = await orders.cancelOrder(ctx.user!.id, input.orderNumber);
  return { ...result, order: await orders.getOrderForViewer(input.orderNumber, { userId: ctx.user!.id }) };
});

export const trackOrderAction = guards.action({ access: 'public', input: s.trackOrder }, async ({ input }) => {
  const { ip } = await session.requestMeta();
  await hitRateLimit('orders.track', [
    { key: ip ?? '', max: 20, windowSeconds: 600 },
    { key: input.orderNumber.toUpperCase(), max: 10, windowSeconds: 600 },
  ]);
  return orders.trackOrder(input.orderNumber, input.email);
});

export const claimStatusAction = guards.action({ access: 'customer', input: z.object({}) }, async ({ ctx }) => orders.claimableGuestOrders(ctx.user!.id));

export const claimOrdersAction = guards.action({ access: 'customer', input: z.object({}) }, async ({ ctx }) => orders.claimGuestOrders(ctx.user!.id));

