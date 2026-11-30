import { sql } from 'drizzle-orm';

/**
 * When order `o` was delivered: the courier's delivery scan when a shipment
 * recorded one, otherwise the moment staff marked the order delivered (order
 * status history). Without the fallback, an order delivered by hand from the
 * admin (no shipment row) never opens the exchange window. The order alias
 * must be `o`.
 */
export const DELIVERED_AT_SQL = sql`COALESCE(
  (SELECT max(s.delivered_at) FROM shipments s WHERE s.order_id = o.id),
  (SELECT max(h.created_at) FROM order_status_history h WHERE h.order_id = o.id AND h.to_status = 'delivered')
)`;
