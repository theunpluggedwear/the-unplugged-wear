import 'server-only';
import { sql } from 'drizzle-orm';
import type { Transaction } from '../../platform/db/index.ts';
import { uuidv7 } from '../../platform/ids/index.ts';
import type { FulfillmentStatus } from '../../integrations/fulfillment/index.ts';
import { canTransitionOrder } from '../../platform/status/index.ts';


export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'failed' | 'refunded';

export function orderStatusFor(status: FulfillmentStatus): OrderStatus | null {
  switch (status) {
    case 'pending': return null;
    case 'submitted':
    case 'on_hold': return 'confirmed';
    case 'in_production': return 'processing';
    case 'shipped':
    case 'delivery_exception':
    case 'rto_initiated': return 'shipped';
    case 'delivered': return 'delivered';
    case 'returned': return 'failed';
    case 'cancelled': return 'cancelled';
    case 'failed': return 'failed';
  }
}

export async function advanceOrderStatus(tx: Transaction, orderId: string, to: OrderStatus, note: string, actor = 'system'): Promise<boolean> {
  const { rows: [order] } = await tx.execute<{ status: OrderStatus }>(sql`SELECT status FROM orders WHERE id = ${orderId} FOR UPDATE`);
  if (!order || order.status === to) return false;
  const from = order.status;
  if (!canTransitionOrder(from, to)) return false;
  await tx.execute(sql`UPDATE orders SET status = ${to}, updated_at = now() WHERE id = ${orderId}`);
  await tx.execute(sql`INSERT INTO order_status_history (id, order_id, from_status, to_status, note, actor)
    VALUES (${uuidv7()}, ${orderId}, ${from}, ${to}, ${note.slice(0, 500)}, ${actor})`);
  return true;
}
