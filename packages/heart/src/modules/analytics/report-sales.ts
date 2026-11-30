import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';
import type { ReportPeriod } from './report-overview.ts';

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const bounds = (p: ReportPeriod) => ({ from: new Date(`${p.from}T00:00:00+05:30`), to: new Date(`${p.to}T23:59:59.999+05:30`) });
/** Paid (or since refunded) orders placed in the period — the sales base for every report here. */
const SOLD = (from: Date, to: Date) => sql`o.payment_status IN ('paid','refunded') AND o.created_at BETWEEN ${from} AND ${to}`;

export interface ReportSales {
  bestSellers: Array<{ productId: string; name: string; slug: string | null; image: string | null; units: number; revenue: number; orders: number; averagePrice: number; exchangedUnits: number }>;
  byType: Array<{ type: string; units: number; revenue: number }>;
  sizes: Array<{ size: string; units: number }>;
  colours: Array<{ colour: string; units: number }>;
  discounts: Array<{ code: string; uses: number; revenue: number; discountGiven: number }>;
  totals: { units: number; revenue: number; discountGiven: number; ordersWithDiscount: number; orders: number };
}

/** What sold in the period: products, product types, sizes, colours and discount codes. */
export async function getReportSales(period: ReportPeriod): Promise<ReportSales> {
  const db = getDb();
  const { from, to } = bounds(period);
  const [best, types, sizes, colours, codes, totals] = await Promise.all([
    db.execute<{ product_id: string; name: string; slug: string | null; image: string | null; units: number; revenue: string; orders: number; exchanged: number }>(sql`
      SELECT oi.product_id, max(oi.product_name) AS name, max(p.slug) AS slug,
        (SELECT i.url FROM product_images i WHERE i.product_id = oi.product_id ORDER BY i.is_primary DESC, i.sort_order LIMIT 1) AS image,
        sum(oi.qty)::int AS units, sum(oi.line_total) AS revenue, count(DISTINCT oi.order_id)::int AS orders,
        COALESCE((SELECT sum(ri.qty) FROM return_items ri JOIN order_items x ON x.id = ri.order_item_id JOIN orders xo ON xo.id = x.order_id
                  WHERE x.product_id = oi.product_id AND xo.payment_status IN ('paid','refunded') AND xo.created_at BETWEEN ${from} AND ${to}), 0)::int AS exchanged
      FROM order_items oi JOIN orders o ON o.id = oi.order_id LEFT JOIN products p ON p.id = oi.product_id
      WHERE ${SOLD(from, to)}
      GROUP BY oi.product_id ORDER BY revenue DESC, units DESC LIMIT 20`),
    db.execute<{ type: string | null; units: number; revenue: string }>(sql`
      SELECT p.product_type AS type, sum(oi.qty)::int AS units, sum(oi.line_total) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id LEFT JOIN products p ON p.id = oi.product_id
      WHERE ${SOLD(from, to)} GROUP BY p.product_type ORDER BY revenue DESC`),
    db.execute<{ size: string; units: number }>(sql`
      SELECT oi.options->>'Size' AS size, sum(oi.qty)::int AS units
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE ${SOLD(from, to)} AND oi.options->>'Size' IS NOT NULL GROUP BY 1 ORDER BY units DESC`),
    db.execute<{ colour: string; units: number }>(sql`
      SELECT oi.options->>'Color' AS colour, sum(oi.qty)::int AS units
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE ${SOLD(from, to)} AND oi.options->>'Color' IS NOT NULL GROUP BY 1 ORDER BY units DESC LIMIT 12`),
    db.execute<{ code: string; uses: number; revenue: string; discount: string }>(sql`
      SELECT d.code, count(*)::int AS uses, sum(o.grand_total) AS revenue, sum(o.discount) AS discount
      FROM orders o JOIN discount_codes d ON d.id = o.discount_code_id
      WHERE ${SOLD(from, to)} GROUP BY d.code ORDER BY uses DESC, revenue DESC LIMIT 20`),
    db.execute<{ units: number; revenue: string; discount: string; with_discount: number; orders: number }>(sql`
      SELECT
        COALESCE((SELECT sum(oi.qty) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE ${SOLD(from, to)}), 0)::int AS units,
        COALESCE((SELECT sum(oi.line_total) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE ${SOLD(from, to)}), 0) AS revenue,
        COALESCE((SELECT sum(o.discount) FROM orders o WHERE ${SOLD(from, to)}), 0) AS discount,
        (SELECT count(*) FROM orders o WHERE ${SOLD(from, to)} AND o.discount > 0)::int AS with_discount,
        (SELECT count(*) FROM orders o WHERE ${SOLD(from, to)})::int AS orders`),
  ]);
  const t = totals.rows[0];
  return {
    bestSellers: best.rows.map((r) => ({
      productId: r.product_id, name: r.name, slug: r.slug, image: r.image, units: r.units, revenue: num(r.revenue), orders: r.orders,
      averagePrice: r.units > 0 ? num(r.revenue) / r.units : 0, exchangedUnits: r.exchanged,
    })),
    byType: types.rows.map((r) => ({ type: r.type ?? 'other', units: r.units, revenue: num(r.revenue) })),
    sizes: sizes.rows.map((r) => ({ size: r.size, units: r.units })),
    colours: colours.rows.map((r) => ({ colour: r.colour, units: r.units })),
    discounts: codes.rows.map((r) => ({ code: r.code, uses: r.uses, revenue: num(r.revenue), discountGiven: num(r.discount) })),
    totals: { units: t?.units ?? 0, revenue: num(t?.revenue), discountGiven: num(t?.discount), ordersWithDiscount: t?.with_discount ?? 0, orders: t?.orders ?? 0 },
  };
}

export interface ReportCustomers {
  newVsReturning: { newCustomers: number; returningCustomers: number; newRevenue: number; returningRevenue: number };
  /** Of customers who bought in the period, the share who have bought more than once (ever, up to period end). */
  repeatRate: number | null;
  buyers: number;
  topCustomers: Array<{ key: string; profileId: string | null; name: string; email: string | null; orders: number; spend: number; lastOrderAt: string }>;
  states: Array<{ state: string; orders: number; revenue: number }>;
  cities: Array<{ city: string; state: string | null; orders: number; revenue: number }>;
}

/** Who bought in the period: new vs returning, repeat rate, top customers, where orders went. */
export async function getReportCustomers(period: ReportPeriod): Promise<ReportCustomers> {
  const db = getDb();
  const { from, to } = bounds(period);
  // One buyer key per person: their profile, else their account, else the guest email.
  const WHO = sql`COALESCE(o.for_profile_id::text, o.placed_by_user_id::text, lower(o.guest_email))`;
  const [split, top, states, cities] = await Promise.all([
    db.execute<{ new_c: number; ret_c: number; new_rev: string; ret_rev: string; buyers: number; repeaters: number }>(sql`
      WITH firsts AS (
        SELECT ${WHO} AS who, min(o.created_at) AS first_at FROM orders o WHERE o.payment_status IN ('paid','refunded') GROUP BY 1
      ), lifetime AS (
        SELECT ${WHO} AS who, count(*) AS n FROM orders o WHERE o.payment_status IN ('paid','refunded') AND o.created_at <= ${to} GROUP BY 1
      ), period AS (
        SELECT ${WHO} AS who, sum(o.grand_total) AS revenue FROM orders o WHERE ${SOLD(from, to)} GROUP BY 1
      )
      SELECT
        count(*) FILTER (WHERE f.first_at >= ${from})::int AS new_c,
        count(*) FILTER (WHERE f.first_at < ${from})::int AS ret_c,
        COALESCE(sum(p.revenue) FILTER (WHERE f.first_at >= ${from}), 0) AS new_rev,
        COALESCE(sum(p.revenue) FILTER (WHERE f.first_at < ${from}), 0) AS ret_rev,
        count(*)::int AS buyers,
        count(*) FILTER (WHERE l.n > 1)::int AS repeaters
      FROM period p JOIN firsts f ON f.who = p.who JOIN lifetime l ON l.who = p.who
      WHERE p.who IS NOT NULL`),
    db.execute<{ who: string; profile_id: string | null; name: string | null; email: string | null; orders: number; spend: string; last_at: string }>(sql`
      SELECT ${WHO} AS who, max(COALESCE(o.for_profile_id, pr.id)::text) AS profile_id,
        max(COALESCE(NULLIF(o.guest_name, ''), NULLIF(trim(concat_ws(' ', pr.first_name, pr.last_name)), ''), o.shipping_address->>'fullName')) AS name,
        max(COALESCE(o.guest_email, u.email)) AS email,
        count(*)::int AS orders, sum(o.grand_total) AS spend, max(o.created_at) AS last_at
      FROM orders o LEFT JOIN users u ON u.id = o.placed_by_user_id LEFT JOIN profiles pr ON pr.user_id = o.placed_by_user_id
      WHERE ${SOLD(from, to)} GROUP BY 1 ORDER BY spend DESC LIMIT 10`),
    db.execute<{ state: string | null; orders: number; revenue: string }>(sql`
      SELECT NULLIF(trim(o.shipping_address->>'state'), '') AS state, count(*)::int AS orders, sum(o.grand_total) AS revenue
      FROM orders o WHERE ${SOLD(from, to)} GROUP BY 1 ORDER BY revenue DESC LIMIT 12`),
    db.execute<{ city: string | null; state: string | null; orders: number; revenue: string }>(sql`
      SELECT initcap(NULLIF(trim(o.shipping_address->>'city'), '')) AS city, max(o.shipping_address->>'state') AS state, count(*)::int AS orders, sum(o.grand_total) AS revenue
      FROM orders o WHERE ${SOLD(from, to)} GROUP BY 1 ORDER BY revenue DESC LIMIT 10`),
  ]);
  const s = split.rows[0];
  const buyers = s?.buyers ?? 0;
  return {
    newVsReturning: { newCustomers: s?.new_c ?? 0, returningCustomers: s?.ret_c ?? 0, newRevenue: num(s?.new_rev), returningRevenue: num(s?.ret_rev) },
    repeatRate: buyers > 0 ? ((s?.repeaters ?? 0) / buyers) * 100 : null,
    buyers,
    topCustomers: top.rows.map((r) => ({
      key: r.who, profileId: r.profile_id, name: r.name || r.email || 'Customer', email: r.email, orders: r.orders, spend: num(r.spend),
      lastOrderAt: new Date(r.last_at).toISOString(),
    })),
    states: states.rows.map((r) => ({ state: r.state ?? 'Not given', orders: r.orders, revenue: num(r.revenue) })),
    cities: cities.rows.map((r) => ({ city: r.city ?? 'Not given', state: r.state, orders: r.orders, revenue: num(r.revenue) })),
  };
}
