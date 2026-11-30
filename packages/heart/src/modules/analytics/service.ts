import 'server-only';
import { sql } from 'drizzle-orm';
import { cacheLife, cacheTag } from 'next/cache.js';
import { getDb, withTransaction, type Transaction } from '../../platform/db/index.ts';
import { uuidv7 } from '../../platform/ids/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { getEmailSender } from '../../integrations/email/index.ts';

export const REPORT_TAGS = {
  dashboardKpis: 'report:dashboard-kpis',
  dashboardSales: 'report:dashboard-sales',
  dashboardProducts: 'report:dashboard-products',
  dashboardInventory: 'report:dashboard-inventory',
  dashboardRecent: 'report:dashboard-recent',
  reportKpis: 'report:kpis',
  reportDemand: 'report:demand',
  reportTraffic: 'report:traffic',
  reportTopProducts: 'report:top-products',
  abandonedStats: 'report:abandoned-stats',
  abandonedList: 'report:abandoned-list',
  all: 'report:all',
} as const;

export interface AbandonedCartRow {
  id: string;
  cartId: string;
  email: string | null;
  items: Array<{ name: string; qty: number }>;
  cartTotal: number;
  abandonedAt: string;
  remindedAt: string | null;
  status: 'detected' | 'reminded' | 'converted' | 'recovered';
}

export type DashboardOrderStatus =
  | 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered'
  | 'cancelled' | 'failed' | 'refunded';

export interface RevenueMetricDefinition {
  key: 'netCapturedRevenue' | 'paidOrderValue';
  label: string;
  description: string;
}

export const DASHBOARD_REVENUE_METRIC: RevenueMetricDefinition = {
  key: 'netCapturedRevenue',
  label: 'Net captured revenue',
  description: 'Captured payments minus refunds within the selected range.',
};

export const REPORT_REVENUE_METRIC: RevenueMetricDefinition = {
  key: 'paidOrderValue',
  label: 'Paid order value',
  description: 'Gross grand_total of paid orders; refunds are not deducted.',
};

export interface DashboardSummary {
  revenueToday: number;
  ordersToday: number;
  averageOrder: number;
  conversionRate: number;
  netCapturedRevenue: number;
  revenueMetric: RevenueMetricDefinition;
  deltas: { revenue: number; orders: number; averageOrder: number; conversion: number };
  /** Day-by-day values behind each KPI card; `days` are IST dates (YYYY-MM-DD) when live. */
  kpiSeries: { days?: string[]; revenue: number[]; orders: number[]; averageOrder: number[]; conversion: number[] };
  trend: Array<{ day: string; value: number; previous: number }>;
  inventoryAlerts: Array<{ name: string; unitsLeft: number; threshold: number; velocityPerDay: number }>;
  topProducts: Array<{
    name: string;
    revenue: number;
    units: number;
    price: number;
    stock: number;
    imageUrl: string | null;
    imageAlt: string | null;
  }>;
  recentOrders: Array<{ orderNumber: string; customerName: string; total: number; status: DashboardOrderStatus }>;
}

export interface ReportTraffic {
  exitPages: Array<{ page: string; exits: number }>;
  referrers: Array<{ referrer: string; views: number }>;
}

export interface ReportSummary {
  revenue: number;
  orders: number;
  aov: number;
  refunds: number;
  searches: number;
  zeroResults: number;
  paidOrderValue: number;
  revenueMetric: RevenueMetricDefinition;
  exitPages: ReportTraffic['exitPages'];
  referrers: ReportTraffic['referrers'];
  topProducts: Array<{ name: string; views: number }>;
}

const num = (value: unknown) => (value === null || value === undefined ? 0 : Number(value));

const DAY_MS = 24 * 60 * 60 * 1000;

export function percentDelta(current: number, previous: number): number {
  if (!Number.isFinite(previous) || previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

export function conversionRateFor(conversions: number, sessions: number): number {
  return sessions > 0 ? (conversions / sessions) * 100 : 0;
}

export interface DailyKpiRow {
  [column: string]: unknown;
  revenue: unknown;
  conversions: unknown;
  unique_visitors: unknown;
  page_views: unknown;
}

export function toKpiSeries(rows: DailyKpiRow[]): DashboardSummary['kpiSeries'] {
  const latest = [...rows].reverse().slice(-7);
  return {
    revenue: latest.map((r) => num(r.revenue)),
    orders: latest.map((r) => num(r.conversions)),
    averageOrder: latest.map((r) => {
      const orders = num(r.conversions);
      return orders > 0 ? num(r.revenue) / orders : 0;
    }),
    conversion: latest.map((r) => {
      const unique = num(r.unique_visitors);
      const denominator = Math.max(1, unique > 0 ? unique : num(r.page_views));
      return (num(r.conversions) / denominator) * 100;
    }),
  };
}

export function shiftWindow(from: Date | null, to: Date | null): { from: Date | null; to: Date | null } {
  if (!from || !to) return { from: null, to: null };
  const days = Math.max(1, Math.floor((to.getTime() - from.getTime()) / DAY_MS) + 1);
  return {
    from: new Date(from.getTime() - days * DAY_MS),
    to: new Date(from.getTime() - 1000),
  };
}

export async function listAbandonedCarts(): Promise<AbandonedCartRow[]> {
  const { rows } = await getDb().execute<{
    id: string; cart_id: string; email: string | null; items: Array<{ name: string; qty: number }>;
    cart_total: string; abandoned_at: Date; reminded_at: Date | null; status: AbandonedCartRow['status'];
  }>(sql`
    SELECT id, cart_id, email, items, cart_total, abandoned_at, reminded_at, status
    FROM abandoned_carts ORDER BY abandoned_at DESC`);
  return rows.map((r) => ({
    id: r.id, cartId: r.cart_id, email: r.email, items: r.items ?? [],
    cartTotal: num(r.cart_total), abandonedAt: new Date(r.abandoned_at).toISOString(),
    remindedAt: r.reminded_at ? new Date(r.reminded_at).toISOString() : null,
    status: r.status,
  }));
}

export async function markAbandonedReminded(id: string, actorId: string): Promise<AbandonedCartRow | null> {
  const updated = await withTransaction(async (tx) => {
    const { rows } = await tx.execute<{
      id: string; cart_id: string; email: string | null; items: Array<{ name: string; qty: number }>;
      cart_total: string; abandoned_at: Date; status: AbandonedCartRow['status'];
    }>(sql`
      UPDATE abandoned_carts SET reminded_at = now(), status = 'reminded'
      WHERE id = ${id}::uuid AND status = 'detected' AND reminded_at IS NULL
      RETURNING id, cart_id, email, items, cart_total, abandoned_at, status`);
    const r = rows[0];
    if (!r) return null;
    if (r.email) {
      await getEmailSender().send({
        to: r.email,
        subject: 'Your bag is waiting',
        template: 'cart.abandoned',
        link: '/cart',
        dedupeKey: `cart.abandoned:${r.cart_id}`,
      });
    }
    return {
      id: r.id, cartId: r.cart_id, email: r.email, items: r.items ?? [],
      cartTotal: num(r.cart_total), abandonedAt: new Date(r.abandoned_at).toISOString(),
      remindedAt: new Date().toISOString(), status: r.status,
    };
  });
  if (!updated) throw new AppError('CONFLICT', 'This reminder was already sent or the cart is no longer detected.');
  return updated;
}

export async function detectAbandonedCarts(hoursIdle = 24): Promise<number> {
  const { rows } = await getDb().execute<{ n: number }>(sql`
    WITH inserted AS (
      INSERT INTO abandoned_carts (id, cart_id, user_id, email, items, cart_total, abandoned_at)
      SELECT gen_random_uuid(), c.id, c.user_id, u.email,
        COALESCE(jsonb_agg(jsonb_build_object('name', ci.product_name, 'qty', ci.qty)), '[]'::jsonb),
        COALESCE(sum(ci.unit_price * ci.qty), 0),
        c.last_activity_at
      FROM carts c
      JOIN cart_items ci ON ci.cart_id = c.id
      LEFT JOIN users u ON u.id = c.user_id
      WHERE c.status = 'active' AND c.last_activity_at < now() - (${hoursIdle} || ' hours')::interval
      GROUP BY c.id, c.user_id, u.email, c.last_activity_at
      ON CONFLICT (cart_id) DO NOTHING
      RETURNING id
    )
    SELECT count(*)::int AS n FROM inserted`);
  return rows[0]?.n ?? 0;
}

export async function markAbandonedConverted(tx: Transaction, cartId: string): Promise<void> {
  await tx.execute(sql`
    UPDATE abandoned_carts
    SET status = CASE WHEN status = 'reminded' THEN 'recovered' ELSE 'converted' END
    WHERE cart_id = ${cartId}::uuid AND status IN ('detected', 'reminded')`);
}

export interface DateRangeFilter {
  from?: string | null;
  to?: string | null;
}

function rangeBounds(range?: DateRangeFilter): { from: Date | null; to: Date | null } {
  const from = range?.from ? new Date(`${range.from}T00:00:00+05:30`) : null;
  const to = range?.to ? new Date(`${range.to}T23:59:59+05:30`) : null;
  return {
    from: from && !Number.isNaN(from.getTime()) ? from : null,
    to: to && !Number.isNaN(to.getTime()) ? to : null,
  };
}

function dashboardWindows(range?: DateRangeFilter) {
  const { from, to } = rangeBounds(range);
  const prev = shiftWindow(from, to);
  const trendLimit = from && to ? sql`LIMIT 35` : sql`LIMIT 7`;
  const paymentWindow = from && to
    ? sql`AND paid_at >= ${from} AND paid_at <= ${to}`
    : from ? sql`AND paid_at >= ${from}` : to ? sql`AND paid_at <= ${to}` : sql``;
  const refundWindow = from && to
    ? sql`AND created_at >= ${from} AND created_at <= ${to}`
    : from ? sql`AND created_at >= ${from}` : to ? sql`AND created_at <= ${to}` : sql``;
  const orderWindow = from && to
    ? sql`AND created_at >= ${from} AND created_at <= ${to}`
    : from ? sql`AND created_at >= ${from}` : to ? sql`AND created_at <= ${to}` : sql``;
  const joinedOrderWindow = from && to
    ? sql`AND o.created_at >= ${from} AND o.created_at <= ${to}`
    : from ? sql`AND o.created_at >= ${from}` : to ? sql`AND o.created_at <= ${to}` : sql``;
  const dailyWindow = from && to
    ? sql`AND date >= ${from} AND date <= ${to}`
    : from ? sql`AND date >= ${from}` : to ? sql`AND date <= ${to}` : sql``;
  const sessionWindow = from && to
    ? sql`AND started_at >= ${from} AND started_at <= ${to}`
    : from ? sql`AND started_at >= ${from}` : to ? sql`AND started_at <= ${to}` : sql``;
  const prevPaymentWindow = prev.from && prev.to
    ? sql`AND paid_at >= ${prev.from} AND paid_at <= ${prev.to}` : sql``;
  const prevRefundWindow = prev.from && prev.to
    ? sql`AND created_at >= ${prev.from} AND created_at <= ${prev.to}` : sql``;
  const prevOrderWindow = prev.from && prev.to
    ? sql`AND created_at >= ${prev.from} AND created_at <= ${prev.to}` : sql``;
  const prevDailyWindow = prev.from && prev.to
    ? sql`AND date >= ${prev.from} AND date <= ${prev.to}` : sql``;
  const prevSessionWindow = prev.from && prev.to
    ? sql`AND started_at >= ${prev.from} AND started_at <= ${prev.to}` : sql``;
  return {
    paymentWindow, refundWindow, orderWindow, joinedOrderWindow, dailyWindow,
    sessionWindow, prevSessionWindow,
    prevPaymentWindow, prevRefundWindow, prevOrderWindow, prevDailyWindow, trendLimit,
  };
}

export type DashboardKpis = Pick<DashboardSummary,
  'revenueToday' | 'ordersToday' | 'averageOrder' | 'conversionRate'
  | 'netCapturedRevenue' | 'revenueMetric' | 'deltas' | 'kpiSeries'>;

const IST_DAY = (column: ReturnType<typeof sql.raw>) => sql`(${column} AT TIME ZONE 'Asia/Kolkata')::date`;

/**
 * Per-day KPI values read live from orders, payments, refunds and sessions
 * (the daily_stats rollup can lag). The chosen range is used when given,
 * capped to its last 31 days; otherwise the last 7 days ending today (IST).
 */
export async function liveKpiSeries(db: ReturnType<typeof getDb>, range?: DateRangeFilter, maxDays = 31): Promise<DashboardSummary['kpiSeries']> {
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const end = range?.to && /^\d{4}-\d{2}-\d{2}$/.test(range.to) && range.to < today ? range.to : today;
  const minStart = new Date(Date.parse(`${end}T00:00:00Z`) - (maxDays - 1) * 86_400_000).toISOString().slice(0, 10);
  const defStart = new Date(Date.parse(`${end}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10);
  const start = range?.from && /^\d{4}-\d{2}-\d{2}$/.test(range.from) && range.from <= end ? (range.from < minStart ? minStart : range.from) : defStart;
  const { rows } = await db.execute<{ day: string; revenue: string; orders: number; sessions: number }>(sql`
    WITH d AS (SELECT generate_series(${start}::date, ${end}::date, interval '1 day')::date AS day)
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
      COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.status IN ('captured','refunded') AND ${IST_DAY(sql.raw('p.paid_at'))} = d.day), 0)
        - COALESCE((SELECT sum(r.amount) FROM refunds r WHERE ${IST_DAY(sql.raw('r.created_at'))} = d.day), 0) AS revenue,
      (SELECT count(*) FROM orders o WHERE o.payment_status = 'paid' AND ${IST_DAY(sql.raw('o.created_at'))} = d.day)::int AS orders,
      (SELECT count(*) FROM analytics_sessions s WHERE ${IST_DAY(sql.raw('s.started_at'))} = d.day)::int AS sessions
    FROM d ORDER BY d.day`);
  return {
    days: rows.map((r) => r.day),
    revenue: rows.map((r) => num(r.revenue)),
    orders: rows.map((r) => r.orders),
    averageOrder: rows.map((r) => (r.orders > 0 ? num(r.revenue) / r.orders : 0)),
    conversion: rows.map((r) => (r.sessions > 0 ? (r.orders / r.sessions) * 100 : 0)),
  };
}

export async function getDashboardKpis(range?: DateRangeFilter): Promise<DashboardKpis> {
  const db = getDb();
  const w = dashboardWindows(range);
  const [kpi, prevKpi, kpiRows, sessions, prevSessions, conversions, prevConversions] = await Promise.all([
    db.execute<{ revenue: string; orders: string }>(sql`
      SELECT
        COALESCE((SELECT sum(amount) FROM payments WHERE status IN ('captured','refunded') ${w.paymentWindow}), 0)
        - COALESCE((SELECT sum(amount) FROM refunds WHERE true ${w.refundWindow}), 0) AS revenue,
        (SELECT count(*) FROM orders WHERE payment_status = 'paid' ${w.orderWindow}) AS orders`),
    db.execute<{ revenue: string; orders: string }>(sql`
      SELECT
        COALESCE((SELECT sum(amount) FROM payments WHERE status IN ('captured','refunded') ${w.prevPaymentWindow}), 0)
        - COALESCE((SELECT sum(amount) FROM refunds WHERE true ${w.prevRefundWindow}), 0) AS revenue,
        (SELECT count(*) FROM orders WHERE payment_status = 'paid' ${w.prevOrderWindow}) AS orders`),
    liveKpiSeries(db, range),
    db.execute<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM analytics_sessions WHERE true ${w.sessionWindow}`),
    db.execute<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM analytics_sessions WHERE true ${w.prevSessionWindow}`),
    db.execute<{ n: number }>(sql`SELECT COALESCE(sum(conversions), 0)::int AS n FROM daily_stats WHERE true ${w.dailyWindow}`),
    db.execute<{ n: number }>(sql`SELECT COALESCE(sum(conversions), 0)::int AS n FROM daily_stats WHERE true ${w.prevDailyWindow}`),
  ]);
  const revenue = num(kpi.rows[0]?.revenue);
  const orders = num(kpi.rows[0]?.orders);
  const averageOrder = orders > 0 ? revenue / orders : 0;
  const sessionCount = sessions.rows[0]?.n ?? 0;
  const prevSessionCount = prevSessions.rows[0]?.n ?? 0;
  const conversionRate = conversionRateFor(num(conversions.rows[0]?.n), sessionCount);
  const prevConversionRate = conversionRateFor(num(prevConversions.rows[0]?.n), prevSessionCount);
  const prevRevenue = num(prevKpi.rows[0]?.revenue);
  const prevOrders = num(prevKpi.rows[0]?.orders);
  return {
    revenueToday: revenue,
    ordersToday: orders,
    averageOrder,
    conversionRate,
    netCapturedRevenue: revenue,
    revenueMetric: DASHBOARD_REVENUE_METRIC,
    deltas: {
      revenue: percentDelta(revenue, prevRevenue),
      orders: percentDelta(orders, prevOrders),
      averageOrder: percentDelta(averageOrder, prevOrders > 0 ? prevRevenue / prevOrders : 0),
      conversion: percentDelta(conversionRate, prevConversionRate),
    },
    kpiSeries: kpiRows,
  };
}

export async function getDashboardSales(range?: DateRangeFilter): Promise<DashboardSummary['trend']> {
  const db = getDb();
  // Live per-day net revenue for this period and the one just before it (same length).
  const current = await liveKpiSeries(db, range);
  const days = current.days ?? [];
  const len = days.length;
  const prevEnd = len ? new Date(Date.parse(`${days[0]}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10) : undefined;
  const prevStart = prevEnd ? new Date(Date.parse(`${prevEnd}T00:00:00Z`) - (len - 1) * 86_400_000).toISOString().slice(0, 10) : undefined;
  const previous = prevStart && prevEnd ? await liveKpiSeries(db, { from: prevStart, to: prevEnd }) : { revenue: [] as number[] };
  const label = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
  return days.map((d, i) => ({ day: label(d), value: current.revenue[i] ?? 0, previous: previous.revenue[i] ?? 0 }));
}

export async function getDashboardProducts(range?: DateRangeFilter): Promise<DashboardSummary['topProducts']> {
  const db = getDb();
  const w = dashboardWindows(range);
  const { rows } = await db.execute<{
    name: string; revenue: string; units: string; price: string; stock: string;
    image_url: string | null; image_alt: string | null;
  }>(sql`
    SELECT oi.product_name AS name, sum(oi.line_total) AS revenue, sum(oi.qty) AS units,
      COALESCE(max(p.price), 0) AS price, COALESCE(max(p.stock), 0) AS stock,
      max(img.url) AS image_url, max(img.alt) AS image_alt
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN products p ON p.id = oi.product_id
    LEFT JOIN LATERAL (
      SELECT pi.url, pi.alt FROM product_images pi
      WHERE pi.product_id = p.id AND pi.variant_id IS NULL
      ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1
    ) img ON true
    WHERE o.payment_status = 'paid' ${w.joinedOrderWindow}
    GROUP BY p.id, oi.product_name ORDER BY revenue DESC LIMIT 5`);
  return rows.map((r) => ({
    name: r.name, revenue: num(r.revenue), units: num(r.units), price: num(r.price), stock: num(r.stock),
    imageUrl: r.image_url ?? null, imageAlt: r.image_alt ?? null,
  }));
}

export async function getDashboardInventory(): Promise<DashboardSummary['inventoryAlerts']> {
  const db = getDb();
  const [alerts, velocity] = await Promise.all([
    db.execute<{ product_id: string; name: string; units_left: number; threshold: number }>(sql`
      SELECT p.id AS product_id, p.name, p.stock AS units_left,
        COALESCE(p.low_stock_threshold, 5) AS threshold
      FROM products p
      WHERE p.status = 'active' AND p.stock <= COALESCE(p.low_stock_threshold, 5)
      ORDER BY p.stock ASC LIMIT 5`),
    db.execute<{ product_id: string; velocity: string }>(sql`
      SELECT oi.product_id, COALESCE(sum(oi.qty), 0)::numeric / 7 AS velocity
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE o.payment_status = 'paid' AND o.created_at >= now() - interval '7 days'
      GROUP BY oi.product_id`),
  ]);
  const byProduct = new Map(velocity.rows.map((r) => [r.product_id, num(r.velocity)]));
  return alerts.rows.map((r) => ({
    name: r.name, unitsLeft: r.units_left, threshold: r.threshold,
    velocityPerDay: byProduct.get(r.product_id) ?? 0,
  }));
}

export async function getDashboardRecent(range?: DateRangeFilter): Promise<DashboardSummary['recentOrders']> {
  const db = getDb();
  const w = dashboardWindows(range);
  const { rows } = await db.execute<{
    order_number: string; customer_name: string; total: string; status: DashboardOrderStatus;
  }>(sql`
    SELECT o.order_number,
      -- Guest name, else the account holder's name, else the name on the address, else their email.
      COALESCE(NULLIF(o.guest_name, ''), NULLIF(trim(concat_ws(' ', pr.first_name, pr.last_name)), ''),
               NULLIF(o.shipping_address->>'fullName', ''), u.email, 'Customer') AS customer_name,
      o.grand_total AS total, o.status
    FROM orders o
    LEFT JOIN users u ON u.id = o.placed_by_user_id
    LEFT JOIN profiles pr ON pr.user_id = o.placed_by_user_id
    WHERE true ${w.joinedOrderWindow} ORDER BY o.created_at DESC LIMIT 6`);
  return rows.map((r) => ({
    orderNumber: r.order_number, customerName: r.customer_name, total: num(r.total), status: r.status,
  }));
}

export async function getDashboardSummary(range?: DateRangeFilter): Promise<DashboardSummary> {
  const [kpis, trend, topProducts, inventoryAlerts, recentOrders] = await Promise.all([
    getDashboardKpis(range),
    getDashboardSales(range),
    getDashboardProducts(range),
    getDashboardInventory(),
    getDashboardRecent(range),
  ]);
  return { ...kpis, trend, topProducts, inventoryAlerts, recentOrders };
}

export type ReportKpis = Pick<ReportSummary,
  'revenue' | 'orders' | 'aov' | 'refunds' | 'paidOrderValue' | 'revenueMetric'>;
export type ReportDemand = Pick<ReportSummary, 'searches' | 'zeroResults'>;

export async function getReportKpis(): Promise<ReportKpis> {
  const db = getDb();
  const [sales, refunds] = await Promise.all([
    db.execute<{ revenue: string; orders: string }>(sql`
      SELECT COALESCE(sum(grand_total), 0) AS revenue, count(*) AS orders
      FROM orders WHERE payment_status = 'paid'`),
    db.execute<{ amount: string }>(sql`SELECT COALESCE(sum(amount), 0) AS amount FROM refunds`),
  ]);
  const revenue = num(sales.rows[0]?.revenue);
  const orders = num(sales.rows[0]?.orders);
  return {
    revenue,
    orders,
    aov: orders > 0 ? revenue / orders : 0,
    refunds: num(refunds.rows[0]?.amount),
    paidOrderValue: revenue,
    revenueMetric: REPORT_REVENUE_METRIC,
  };
}

export async function getReportSearchDemand(): Promise<ReportDemand> {
  const { rows } = await getDb().execute<{ searches: string; zero: string }>(sql`
    SELECT count(*) AS searches, count(*) FILTER (WHERE hits = 0) AS zero FROM search_terms`);
  return { searches: num(rows[0]?.searches), zeroResults: num(rows[0]?.zero) };
}

export async function getReportTopProducts(): Promise<ReportSummary['topProducts']> {
  const { rows } = await getDb().execute<{ name: string; views: string }>(sql`
    SELECT p.name, count(*) AS views FROM product_views pv
    JOIN products p ON p.id = pv.product_id
    GROUP BY p.name ORDER BY views DESC LIMIT 10`);
  return rows.map((r) => ({ name: r.name, views: num(r.views) }));
}

export async function getReportTraffic(): Promise<ReportTraffic> {
  const db = getDb();
  const [exits, referrers] = await Promise.all([
    db.execute<{ page: string; exits: string }>(sql`
      SELECT page, sum(n) AS exits
      FROM (
        SELECT e.key AS page, e.value::text::int AS n
        FROM daily_stats ds, jsonb_each(ds.exits_by_page) AS e(key, value)
        WHERE ds.exits_by_page <> '{}'::jsonb
      ) rolled
      GROUP BY page ORDER BY exits DESC LIMIT 10`),
    db.execute<{ referrer: string; views: string }>(sql`
      SELECT referrer, count(*) AS views FROM page_views
      WHERE referrer IS NOT NULL AND referrer <> ''
      GROUP BY referrer ORDER BY views DESC LIMIT 10`),
  ]);
  return {
    exitPages: exits.rows.map((r) => ({ page: r.page, exits: num(r.exits) })),
    referrers: referrers.rows.map((r) => ({ referrer: r.referrer, views: num(r.views) })),
  };
}

export async function getReportSummary(): Promise<ReportSummary> {
  const [kpis, demand, traffic, topProducts] = await Promise.all([
    getReportKpis(), getReportSearchDemand(), getReportTraffic(), getReportTopProducts(),
  ]);
  return { ...kpis, ...demand, ...traffic, topProducts };
}

export async function getAbandonedStats(): Promise<{
  atRisk: number; recoverableValue: number; recoveryRate: number;
}> {
  const { rows } = await getDb().execute<{
    at_risk: number; recoverable: string; total: number; converted: number;
  }>(sql`
    SELECT count(*) FILTER (WHERE status = 'detected')::int AS at_risk,
      COALESCE(sum(cart_total) FILTER (WHERE status = 'detected'), 0) AS recoverable,
      count(*)::int AS total,
      count(*) FILTER (WHERE status IN ('converted','recovered'))::int AS converted
    FROM abandoned_carts`);
  const total = num(rows[0]?.total);
  return {
    atRisk: num(rows[0]?.at_risk),
    recoverableValue: num(rows[0]?.recoverable),
    recoveryRate: total > 0 ? (num(rows[0]?.converted) / total) * 100 : 0,
  };
}

export async function rollupDaily(): Promise<number> {
  const { rows } = await getDb().execute<{ n: number }>(sql`
    WITH rolled AS (
      INSERT INTO daily_stats (id, date, page_views, unique_visitors, exits_by_page, conversions, revenue)
      SELECT ${uuidv7()}::uuid, current_date,
        (SELECT count(*) FROM page_views WHERE ts::date = current_date),
        (SELECT count(DISTINCT session_id) FROM page_views WHERE ts::date = current_date),
        (SELECT COALESCE(jsonb_object_agg(page, n), '{}'::jsonb)
          FROM (SELECT page, count(*)::int AS n FROM page_views
                WHERE exited AND ts::date = current_date GROUP BY page) exits),
        (SELECT count(*) FROM orders WHERE payment_status = 'paid' AND created_at::date = current_date),
        (SELECT COALESCE(sum(amount), 0) FROM payments WHERE status = 'captured' AND paid_at::date = current_date)
      ON CONFLICT (date) DO UPDATE SET
        page_views = EXCLUDED.page_views, unique_visitors = EXCLUDED.unique_visitors,
        exits_by_page = EXCLUDED.exits_by_page,
        conversions = EXCLUDED.conversions, revenue = EXCLUDED.revenue
      RETURNING date
    )
    SELECT count(*)::int AS n FROM rolled`);
  return rows[0]?.n ?? 0;
}

export async function cachedListAbandonedCarts(): Promise<AbandonedCartRow[]> {
  'use cache';
  cacheTag(REPORT_TAGS.abandonedList, REPORT_TAGS.all);
  cacheLife('minutes');
  return listAbandonedCarts();
}

export async function cachedGetDashboardKpis(range?: DateRangeFilter): Promise<DashboardKpis> {
  'use cache';
  cacheTag(REPORT_TAGS.dashboardKpis, REPORT_TAGS.all);
  cacheLife('minutes');
  return getDashboardKpis(range);
}

export async function cachedGetDashboardSales(range?: DateRangeFilter): Promise<DashboardSummary['trend']> {
  'use cache';
  cacheTag(REPORT_TAGS.dashboardSales, REPORT_TAGS.all);
  cacheLife('minutes');
  return getDashboardSales(range);
}

export async function cachedGetDashboardProducts(range?: DateRangeFilter): Promise<DashboardSummary['topProducts']> {
  'use cache';
  cacheTag(REPORT_TAGS.dashboardProducts, REPORT_TAGS.all);
  cacheLife('minutes');
  return getDashboardProducts(range);
}

export async function cachedGetDashboardInventory(): Promise<DashboardSummary['inventoryAlerts']> {
  'use cache';
  cacheTag(REPORT_TAGS.dashboardInventory, REPORT_TAGS.all);
  cacheLife('minutes');
  return getDashboardInventory();
}

export async function cachedGetDashboardRecent(range?: DateRangeFilter): Promise<DashboardSummary['recentOrders']> {
  'use cache';
  cacheTag(REPORT_TAGS.dashboardRecent, REPORT_TAGS.all);
  cacheLife('minutes');
  return getDashboardRecent(range);
}

export async function cachedGetDashboardSummary(range?: DateRangeFilter): Promise<DashboardSummary> {
  'use cache';
  cacheTag(
    REPORT_TAGS.dashboardKpis, REPORT_TAGS.dashboardSales, REPORT_TAGS.dashboardProducts,
    REPORT_TAGS.dashboardInventory, REPORT_TAGS.dashboardRecent, REPORT_TAGS.all,
  );
  cacheLife('minutes');
  return getDashboardSummary(range);
}

export async function cachedGetReportKpis(): Promise<ReportKpis> {
  'use cache';
  cacheTag(REPORT_TAGS.reportKpis, REPORT_TAGS.all);
  cacheLife('minutes');
  return getReportKpis();
}

export async function cachedGetReportSearchDemand(): Promise<ReportDemand> {
  'use cache';
  cacheTag(REPORT_TAGS.reportDemand, REPORT_TAGS.all);
  cacheLife('minutes');
  return getReportSearchDemand();
}

export async function cachedGetReportTopProducts(): Promise<ReportSummary['topProducts']> {
  'use cache';
  cacheTag(REPORT_TAGS.reportTopProducts, REPORT_TAGS.all);
  cacheLife('minutes');
  return getReportTopProducts();
}

export async function cachedGetReportTraffic(): Promise<ReportTraffic> {
  'use cache';
  cacheTag(REPORT_TAGS.reportTraffic, REPORT_TAGS.all);
  cacheLife('minutes');
  return getReportTraffic();
}

export async function cachedGetReportSummary(): Promise<ReportSummary> {
  'use cache';
  cacheTag(
    REPORT_TAGS.reportKpis, REPORT_TAGS.reportDemand, REPORT_TAGS.reportTraffic,
    REPORT_TAGS.reportTopProducts, REPORT_TAGS.all,
  );
  cacheLife('minutes');
  return getReportSummary();
}

export async function cachedGetAbandonedStats(): Promise<{ atRisk: number; recoverableValue: number; recoveryRate: number }> {
  'use cache';
  cacheTag(REPORT_TAGS.abandonedStats, REPORT_TAGS.all);
  cacheLife('minutes');
  return getAbandonedStats();
}
