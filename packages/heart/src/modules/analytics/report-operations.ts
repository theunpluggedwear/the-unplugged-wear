import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';
import type { ReportPeriod } from './report-overview.ts';

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const bounds = (p: ReportPeriod) => ({ from: new Date(`${p.from}T00:00:00+05:30`), to: new Date(`${p.to}T23:59:59.999+05:30`) });

export interface ReportOperations {
  refunds: {
    total: number; count: number; pending: number; rejected: number;
    byReason: Array<{ reason: string; count: number; amount: number }>;
    byMethod: Array<{ method: string; count: number; amount: number }>;
  };
  returns: {
    requests: number; units: number; open: number; rejected: number;
    /** Returned units ÷ units sold in the period, %. */
    rate: number | null;
    byReason: Array<{ reason: string; units: number }>;
    byType: Array<{ type: string; count: number }>;
    byProduct: Array<{ productId: string; name: string; units: number; sold: number }>;
  };
  delivery: {
    shipped: number; delivered: number;
    /** Average hours from order placed to handed to the courier. */
    hoursToShip: number | null;
    /** Average hours from shipped to delivered. */
    hoursInTransit: number | null;
    /** Delivered on or before the promised date, of delivered orders that had a promise. */
    onTime: { onTime: number; late: number; rate: number | null };
    byCarrier: Array<{ carrier: string; shipments: number; delivered: number }>;
  };
  carts: { abandoned: number; value: number; reminded: number; recovered: number; recoveredValue: number; recoveryRate: number | null };
}

/** After-sale health for the period: refunds, returns, delivery speed and abandoned carts. */
export async function getReportOperations(period: ReportPeriod): Promise<ReportOperations> {
  const db = getDb();
  const { from, to } = bounds(period);
  const [rf, rfReason, rfMethod, rt, rtReason, rtType, rtProduct, sold, dl, carrier, carts] = await Promise.all([
    db.execute<{ total: string; n: number; pending: number; rejected: number }>(sql`
      SELECT COALESCE(sum(amount) FILTER (WHERE status = 'completed'), 0) AS total,
        count(*) FILTER (WHERE status = 'completed')::int AS n,
        count(*) FILTER (WHERE status = 'processing')::int AS pending,
        count(*) FILTER (WHERE status = 'rejected')::int AS rejected
      FROM refunds WHERE created_at BETWEEN ${from} AND ${to}`),
    db.execute<{ reason: string; n: number; amount: string }>(sql`
      SELECT reason, count(*)::int AS n, sum(amount) AS amount FROM refunds
      WHERE status = 'completed' AND created_at BETWEEN ${from} AND ${to} GROUP BY reason ORDER BY amount DESC LIMIT 8`),
    db.execute<{ method: string; n: number; amount: string }>(sql`
      SELECT method, count(*)::int AS n, sum(amount) AS amount FROM refunds
      WHERE status = 'completed' AND created_at BETWEEN ${from} AND ${to} GROUP BY method ORDER BY amount DESC`),
    db.execute<{ requests: number; units: number; open: number; rejected: number }>(sql`
      SELECT count(DISTINCT r.id)::int AS requests, COALESCE(sum(ri.qty), 0)::int AS units,
        count(DISTINCT r.id) FILTER (WHERE r.status NOT IN ('completed','rejected','cancelled'))::int AS open,
        count(DISTINCT r.id) FILTER (WHERE r.status = 'rejected')::int AS rejected
      FROM returns r LEFT JOIN return_items ri ON ri.return_id = r.id WHERE r.created_at BETWEEN ${from} AND ${to}`),
    db.execute<{ reason: string; units: number }>(sql`
      SELECT ri.reason_code AS reason, sum(ri.qty)::int AS units FROM return_items ri JOIN returns r ON r.id = ri.return_id
      WHERE r.created_at BETWEEN ${from} AND ${to} GROUP BY 1 ORDER BY units DESC`),
    db.execute<{ type: string; n: number }>(sql`
      SELECT type, count(*)::int AS n FROM returns WHERE created_at BETWEEN ${from} AND ${to} GROUP BY type ORDER BY n DESC`),
    db.execute<{ product_id: string; name: string; units: number }>(sql`
      SELECT oi.product_id, max(oi.product_name) AS name, sum(ri.qty)::int AS units
      FROM return_items ri JOIN returns r ON r.id = ri.return_id JOIN order_items oi ON oi.id = ri.order_item_id
      WHERE r.created_at BETWEEN ${from} AND ${to} GROUP BY oi.product_id ORDER BY units DESC LIMIT 8`),
    db.execute<{ product_id: string; units: number }>(sql`
      SELECT oi.product_id, sum(oi.qty)::int AS units FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE o.payment_status IN ('paid','refunded') AND o.created_at BETWEEN ${from} AND ${to} GROUP BY oi.product_id`),
    db.execute<{ shipped: number; delivered: number; to_ship: string | null; transit: string | null; on_time: number; late: number }>(sql`
      SELECT count(*) FILTER (WHERE s.shipped_at IS NOT NULL)::int AS shipped,
        count(*) FILTER (WHERE s.delivered_at IS NOT NULL)::int AS delivered,
        avg(extract(epoch FROM s.shipped_at - o.created_at) / 3600) FILTER (WHERE s.shipped_at IS NOT NULL) AS to_ship,
        avg(extract(epoch FROM s.delivered_at - s.shipped_at) / 3600) FILTER (WHERE s.delivered_at IS NOT NULL AND s.shipped_at IS NOT NULL) AS transit,
        count(*) FILTER (WHERE s.delivered_at IS NOT NULL AND o.delivery_estimate_to IS NOT NULL
          AND (s.delivered_at AT TIME ZONE 'Asia/Kolkata')::date <= o.delivery_estimate_to)::int AS on_time,
        count(*) FILTER (WHERE s.delivered_at IS NOT NULL AND o.delivery_estimate_to IS NOT NULL
          AND (s.delivered_at AT TIME ZONE 'Asia/Kolkata')::date > o.delivery_estimate_to)::int AS late
      FROM shipments s JOIN orders o ON o.id = s.order_id
      WHERE COALESCE(s.shipped_at, s.created_at) BETWEEN ${from} AND ${to}`),
    db.execute<{ carrier: string | null; n: number; delivered: number }>(sql`
      SELECT NULLIF(trim(carrier), '') AS carrier, count(*)::int AS n, count(*) FILTER (WHERE delivered_at IS NOT NULL)::int AS delivered
      FROM shipments WHERE COALESCE(shipped_at, created_at) BETWEEN ${from} AND ${to} GROUP BY 1 ORDER BY n DESC`),
    db.execute<{ n: number; value: string; reminded: number; recovered: number; recovered_value: string }>(sql`
      SELECT count(*)::int AS n, COALESCE(sum(cart_total), 0) AS value,
        count(*) FILTER (WHERE reminded_at IS NOT NULL)::int AS reminded,
        count(*) FILTER (WHERE status IN ('converted','recovered'))::int AS recovered,
        COALESCE(sum(cart_total) FILTER (WHERE status IN ('converted','recovered')), 0) AS recovered_value
      FROM abandoned_carts WHERE abandoned_at BETWEEN ${from} AND ${to}`),
  ]);
  const f = rf.rows[0]; const t = rt.rows[0]; const d = dl.rows[0]; const c = carts.rows[0];
  const soldBy = new Map(sold.rows.map((r) => [r.product_id, r.units]));
  const soldUnits = sold.rows.reduce((a, r) => a + r.units, 0);
  const onTime = d?.on_time ?? 0; const late = d?.late ?? 0;
  return {
    refunds: {
      total: num(f?.total), count: f?.n ?? 0, pending: f?.pending ?? 0, rejected: f?.rejected ?? 0,
      byReason: rfReason.rows.map((r) => ({ reason: r.reason, count: r.n, amount: num(r.amount) })),
      byMethod: rfMethod.rows.map((r) => ({ method: r.method, count: r.n, amount: num(r.amount) })),
    },
    returns: {
      requests: t?.requests ?? 0, units: t?.units ?? 0, open: t?.open ?? 0, rejected: t?.rejected ?? 0,
      rate: soldUnits > 0 ? ((t?.units ?? 0) / soldUnits) * 100 : null,
      byReason: rtReason.rows.map((r) => ({ reason: r.reason, units: r.units })),
      byType: rtType.rows.map((r) => ({ type: r.type, count: r.n })),
      byProduct: rtProduct.rows.map((r) => ({ productId: r.product_id, name: r.name, units: r.units, sold: soldBy.get(r.product_id) ?? 0 })),
    },
    delivery: {
      shipped: d?.shipped ?? 0, delivered: d?.delivered ?? 0,
      hoursToShip: d?.to_ship === null || d?.to_ship === undefined ? null : num(d.to_ship),
      hoursInTransit: d?.transit === null || d?.transit === undefined ? null : num(d.transit),
      onTime: { onTime, late, rate: onTime + late > 0 ? (onTime / (onTime + late)) * 100 : null },
      byCarrier: carrier.rows.map((r) => ({ carrier: r.carrier ?? 'Not set', shipments: r.n, delivered: r.delivered })),
    },
    carts: {
      abandoned: c?.n ?? 0, value: num(c?.value), reminded: c?.reminded ?? 0, recovered: c?.recovered ?? 0, recoveredValue: num(c?.recovered_value),
      recoveryRate: (c?.n ?? 0) > 0 ? ((c?.recovered ?? 0) / (c?.n ?? 1)) * 100 : null,
    },
  };
}
