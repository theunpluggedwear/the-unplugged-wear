import { sql } from 'drizzle-orm';

export const DELIVERED_AT_SQL = sql`COALESCE(
  (SELECT max(s.delivered_at) FROM shipments s WHERE s.order_id = o.id),
  (SELECT max(h.created_at) FROM order_status_history h WHERE h.order_id = o.id AND h.to_status = 'delivered')
)`;
