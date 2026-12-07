import { z } from 'zod';

export const group = z.enum(['general', 'brand', 'shipping', 'taxes', 'policies', 'notifications', 'fulfillment']);
export const save = z.object({ group, values: z.record(z.string(), z.unknown()) });
