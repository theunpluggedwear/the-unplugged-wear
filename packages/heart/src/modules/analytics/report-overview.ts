import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';
import { liveKpiSeries } from './service.ts';

/** A report period: inclusive IST dates (YYYY-MM-DD). */
export interface ReportPeriod { from: string; to: string }

export interface ReportOverviewTotals {
  grossRevenue: number;   // rupees captured from paid orders
  refunds: number;        // rupees refunded in the period
  netRevenue: number;     // gross − refunds
  orders: number;         // paid orders
  averageOrder: number;   // gross ÷ paid orders
  sessions: number;
  /** paid orders ÷ sessions, %; null when visits weren't tracked well enough to say. */
  conversion: number | null;
  newCustomers: number;   // accounts whose first paid order falls in the period
  refundRate: number;     // refunds ÷ gross, %
}

export interface ReportOverview {
  period: ReportPeriod;
  previous: ReportPeriod;
  current: ReportOverviewTotals;
  prior: ReportOverviewTotals;
  /** Net revenue per day, this period and the one before, lined up by position. */
  sales: Array<{ day: string; value: number; previous: number }>;
  ordersByStatus: Array<{ status: string; count: number }>;
  paymentMethods: Array<{ method: string; orders: number; amount: number }>;
}

const DAY = 86_400_000;
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const at = (d: string) => Date.parse(`${d}T00:00:00Z`);
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

/** The same-length period immediately before `p`. */
export function previousPeriod(p: ReportPeriod): ReportPeriod {
  const days = Math.round((at(p.to) - at(p.from)) / DAY) + 1;
  return { from: ymd(at(p.from) - days * DAY), to: ymd(at(p.from) - DAY) };
}

async function totals(p: ReportPeriod): Promise<ReportOverviewTotals> {
  const from = new Date(`${p.from}T00:00:00+05:30`);
  const to = new Date(`${p.to}T23:59:59.999+05:30`);
  const { rows: [r] } = await getDb().execute<{ gross: string; refunds: string; orders: number; sessions: number; new_customers: number }>(sql`
    SELECT
      COALESCE((SELECT sum(amount) FROM payments WHERE status IN ('captured','refunded') AND paid_at BETWEEN ${from} AND ${to}), 0) AS gross,
      COALESCE((SELECT sum(amount) FROM refunds WHERE status = 'completed' AND created_at BETWEEN ${from} AND ${to}), 0) AS refunds,
      (SELECT count(*) FROM orders WHERE payment_status IN ('paid','refunded') AND created_at BETWEEN ${from} AND ${to})::int AS orders,
      (SELECT count(*) FROM analytics_sessions WHERE started_at BETWEEN ${from} AND ${to})::int AS sessions,
      (SELECT count(*) FROM (
         SELECT COALESCE(o.for_profile_id::text, o.placed_by_user_id::text, lower(o.guest_email)) AS who, min(o.created_at) AS first_at
         FROM orders o WHERE o.payment_status IN ('paid','refunded')
         GROUP BY 1
       ) f WHERE f.who IS NOT NULL AND f.first_at BETWEEN ${from} AND ${to})::int AS new_customers`);
  const gross = num(r?.gross);
  const refunds = num(r?.refunds);
  const orders = r?.orders ?? 0;
  const sessions = r?.sessions ?? 0;
  return {
    grossRevenue: gross,
    refunds,
    netRevenue: gross - refunds,
    orders,
    averageOrder: orders > 0 ? gross / orders : 0,
    sessions,
    conversion: sessions > 0 && sessions >= orders ? (orders / sessions) * 100 : null,
    newCustomers: r?.new_customers ?? 0,
    refundRate: gross > 0 ? (refunds / gross) * 100 : 0,
  };
}

/** Everything the Overview tab of Analytics & reports shows, for one period. */
export async function getReportOverview(period: ReportPeriod): Promise<ReportOverview> {
  const db = getDb();
  const previous = previousPeriod(period);
  const from = new Date(`${period.from}T00:00:00+05:30`);
  const to = new Date(`${period.to}T23:59:59.999+05:30`);
  const [current, prior, series, prevSeries, statuses, methods] = await Promise.all([
    totals(period),
    totals(previous),
    liveKpiSeries(db, { from: period.from, to: period.to }, 366),
    liveKpiSeries(db, { from: previous.from, to: previous.to }, 366),
    db.execute<{ status: string; n: number }>(sql`
      SELECT status, count(*)::int AS n FROM orders WHERE created_at BETWEEN ${from} AND ${to} GROUP BY status ORDER BY n DESC`),
    db.execute<{ method: string; n: number; amount: string }>(sql`
      SELECT method, count(*)::int AS n, COALESCE(sum(amount), 0) AS amount FROM payments
      WHERE status IN ('captured','refunded') AND paid_at BETWEEN ${from} AND ${to}
      GROUP BY method ORDER BY amount DESC`),
  ]);
  const days = series.days ?? [];
  return {
    period,
    previous,
    current,
    prior,
    sales: days.map((day, i) => ({ day, value: series.revenue[i] ?? 0, previous: prevSeries.revenue[i] ?? 0 })),
    ordersByStatus: statuses.rows.map((r) => ({ status: r.status, count: r.n })),
    paymentMethods: methods.rows.map((r) => ({ method: r.method, orders: r.n, amount: num(r.amount) })),
  };
}
