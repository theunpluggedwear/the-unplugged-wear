import 'server-only';
import { AppError } from '../../platform/errors/index.ts';
import { customAtelier, type FulfillmentPartner } from './adapters.ts';
import { createQikinkPartner } from './qikink.ts';

export * from './adapters.ts';
export * from './qikink.ts';

export const fulfillmentAdapters: readonly FulfillmentPartner[] = [createQikinkPartner(), customAtelier];

export function getFulfillmentPartner(slug: string): FulfillmentPartner {
  const partner = fulfillmentAdapters.find((a) => a.slug === slug);
  if (!partner) throw new AppError('RULE_VIOLATION', `No fulfilment adapter for "${slug}" yet (integrations phase).`);
  return partner;
}

export const qikinkIsSimulated = (): boolean => !process.env.QIKINK_CLIENT_ID?.trim() || !process.env.QIKINK_CLIENT_SECRET?.trim();
