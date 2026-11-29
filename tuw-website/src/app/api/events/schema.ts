import { z } from 'zod';

export const eventSchema = z.object({
  pageViews: z.array(z.object({
    id: z.string().uuid(),
    page: z.string().min(1).max(500),
    referrer: z.string().max(2048).optional(),
    eventKind: z.enum(['pageview', 'heartbeat']).optional(),
    device: z.record(z.unknown()).refine(
      (value) => JSON.stringify(value).length <= 512,
      { message: 'Device hint is too large.' },
    ).optional(),
    durationMs: z.number().int().min(0).max(86400000).optional(),
    exited: z.boolean().optional(),
  })).max(50).optional(),
  productViews: z.array(z.object({
    id: z.string().uuid(),
    productId: z.string().uuid(),
  })).max(50).optional(),
  cartEvents: z.array(z.object({
    id: z.string().uuid(),
    cartId: z.string().uuid(),
    eventType: z.enum(['item_added', 'item_removed', 'qty_changed', 'cart_viewed']),
    payload: z.record(z.unknown()).optional(),
  })).max(50).optional(),
  searches: z.array(z.object({
    id: z.string().uuid(),
    term: z.string().min(1).max(255),
    hits: z.number().int().min(0),
    resultsClicked: z.number().int().min(0).optional(),
  })).max(50).optional(),
}).refine((value) =>
  Object.values(value).some((list) => Array.isArray(list) && list.length > 0),
{ message: 'Send at least one event.' });

export type EventPayload = z.infer<typeof eventSchema>;
