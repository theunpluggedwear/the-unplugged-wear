import 'server-only';
import { sql } from 'drizzle-orm';
import type { Transaction } from '../../platform/db/index.ts';
import { notifyStaff } from '../notifications/index.ts';

const inr = (rupees: string | number) => `₹${Number(rupees).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Tells everyone who can see orders that an order came in. Called once the
 * order is paid, or placed as cash on delivery. Safe to call twice: the
 * dedupe key makes the second call a no-op.
 */
export async function notifyNewOrder(tx: Transaction, orderId: string): Promise<void> {
  const { rows: [o] } = await tx.execute<{ order_number: string; grand_total: string; payment_status: string; name: string | null; items: number; cod: boolean }>(sql`
    SELECT o.order_number, o.grand_total, o.payment_status,
      COALESCE(NULLIF(o.guest_name, ''), NULLIF(trim(concat_ws(' ', pr.first_name, pr.last_name)), ''), o.shipping_address->>'fullName') AS name,
      (SELECT coalesce(sum(oi.qty), 0)::int FROM order_items oi WHERE oi.order_id = o.id) AS items,
      EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.method = 'cod') AS cod
    FROM orders o LEFT JOIN profiles pr ON pr.user_id = o.placed_by_user_id
    WHERE o.id = ${orderId}::uuid`);
  if (!o) return;
  if (o.payment_status !== 'paid' && !o.cod) return; // unpaid online orders wait for the payment
  await notifyStaff(tx, 'order.view', [{
    kind: 'order',
    title: `New order ${o.order_number} · ${inr(o.grand_total)}`,
    body: `${o.name ?? 'A customer'} · ${o.items} ${o.items === 1 ? 'item' : 'items'}${o.cod && o.payment_status !== 'paid' ? ' · cash on delivery' : ' · paid'}`,
    link: `/orders?open=${encodeURIComponent(o.order_number)}`,
    dedupeKey: `order.new:${o.order_number}`,
  }]);
}
