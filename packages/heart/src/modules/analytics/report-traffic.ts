import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';
import type { ReportPeriod } from './report-overview.ts';

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const bounds = (p: ReportPeriod) => ({ from: new Date(`${p.from}T00:00:00+05:30`), to: new Date(`${p.to}T23:59:59.999+05:30`) });
const IST = (col: string) => sql.raw(`(${col} AT TIME ZONE 'Asia/Kolkata')::date`);

export interface ReportTraffic {
  /** Whether the storefront is currently allowed to record visits (Settings → General). */
  trackingEnabled: boolean;
  totals: { sessions: number; visitors: number; pageViews: number; pagesPerSession: number | null; avgSeconds: number | null };
  daily: Array<{ day: string; sessions: number; pageViews: number }>;
  /** Step counts for the period: visits → product views → bag adds → orders placed → paid. */
  funnel: Array<{ step: string; count: number }>;
  landingPages: Array<{ page: string; sessions: number }>;
  topPages: Array<{ page: string; views: number }>;
  referrers: Array<{ source: string; views: number }>;
  devices: Array<{ device: string; sessions: number }>;
  productViews: Array<{ productId: string; name: string; views: number; sold: number }>;
}

export interface ReportSearch {
  totals: { searches: number; uniqueTerms: number; zeroResults: number; clickRate: number | null };
  topTerms: Array<{ term: string; searches: number; avgResults: number; clicks: number }>;
  zeroResultTerms: Array<{ term: string; searches: number; lastAt: string }>;
}

/** Turns a referrer URL into a readable source: "google.com", "instagram.com" or "Direct". */
function sourceOf(ref: string): string {
  try { return new URL(ref).hostname.replace(/^www\./, '') || 'Direct'; } catch { return ref.slice(0, 60) || 'Direct'; }
}

export async function getReportTraffic(period: ReportPeriod): Promise<ReportTraffic> {
  const db = getDb();
  const { from, to } = bounds(period);
  const [setting, totals, daily, productViewSessions, carts, orders, landing, top, refs, devices, pv] = await Promise.all([
    db.execute<{ value: unknown }>(sql`SELECT value FROM store_settings WHERE key = 'analytics.enabled'`),
    db.execute<{ sessions: number; visitors: number; views: number; avg_ms: string | null }>(sql`
      SELECT
        (SELECT count(*) FROM analytics_sessions WHERE started_at BETWEEN ${from} AND ${to})::int AS sessions,
        (SELECT count(DISTINCT COALESCE(user_id::text, session_id)) FROM analytics_sessions WHERE started_at BETWEEN ${from} AND ${to})::int AS visitors,
        (SELECT count(*) FROM page_views WHERE event_kind = 'pageview' AND ts BETWEEN ${from} AND ${to})::int AS views,
        (SELECT avg(extract(epoch FROM COALESCE(ended_at, last_seen_at) - started_at) * 1000) FROM analytics_sessions WHERE started_at BETWEEN ${from} AND ${to}) AS avg_ms`),
    db.execute<{ day: string; sessions: number; views: number }>(sql`
      WITH d AS (SELECT generate_series(${period.from}::date, ${period.to}::date, interval '1 day')::date AS day)
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        (SELECT count(*) FROM analytics_sessions s WHERE ${IST('s.started_at')} = d.day)::int AS sessions,
        (SELECT count(*) FROM page_views p WHERE p.event_kind = 'pageview' AND ${IST('p.ts')} = d.day)::int AS views
      FROM d ORDER BY d.day`),
    db.execute<{ n: number }>(sql`SELECT count(DISTINCT session_id)::int AS n FROM product_views WHERE ts BETWEEN ${from} AND ${to}`),
    db.execute<{ n: number }>(sql`SELECT count(DISTINCT cart_id)::int AS n FROM cart_events WHERE event_type = 'item_added' AND ts BETWEEN ${from} AND ${to}`),
    db.execute<{ placed: number; paid: number }>(sql`
      SELECT count(*)::int AS placed, count(*) FILTER (WHERE payment_status IN ('paid','refunded'))::int AS paid
      FROM orders WHERE created_at BETWEEN ${from} AND ${to}`),
    db.execute<{ page: string; n: number }>(sql`
      SELECT pages[1] AS page, count(*)::int AS n FROM analytics_sessions
      WHERE started_at BETWEEN ${from} AND ${to} AND array_length(pages, 1) > 0 GROUP BY 1 ORDER BY n DESC LIMIT 10`),
    db.execute<{ page: string; n: number }>(sql`
      SELECT page, count(*)::int AS n FROM page_views WHERE event_kind = 'pageview' AND ts BETWEEN ${from} AND ${to}
      GROUP BY page ORDER BY n DESC LIMIT 10`),
    db.execute<{ referrer: string | null; n: number }>(sql`
      SELECT NULLIF(referrer, '') AS referrer, count(*)::int AS n FROM page_views
      WHERE event_kind = 'pageview' AND ts BETWEEN ${from} AND ${to} GROUP BY 1 ORDER BY n DESC LIMIT 40`),
    db.execute<{ mobile: boolean | null; n: number }>(sql`
      SELECT (device->>'mobile')::boolean AS mobile, count(*)::int AS n FROM analytics_sessions
      WHERE started_at BETWEEN ${from} AND ${to} GROUP BY 1`),
    db.execute<{ product_id: string; name: string; views: number; sold: number }>(sql`
      SELECT pv.product_id, max(p.name) AS name, count(*)::int AS views,
        COALESCE((SELECT sum(oi.qty) FROM order_items oi JOIN orders o ON o.id = oi.order_id
                  WHERE oi.product_id = pv.product_id AND o.payment_status IN ('paid','refunded') AND o.created_at BETWEEN ${from} AND ${to}), 0)::int AS sold
      FROM product_views pv JOIN products p ON p.id = pv.product_id
      WHERE pv.ts BETWEEN ${from} AND ${to} GROUP BY pv.product_id ORDER BY views DESC LIMIT 10`),
  ]);
  const t = totals.rows[0];
  const sessions = t?.sessions ?? 0;
  const views = t?.views ?? 0;
  // Group referrers by site; internal and empty referrers count as direct visits.
  const bySource = new Map<string, number>();
  for (const r of refs.rows) {
    const src = r.referrer ? sourceOf(r.referrer) : 'Direct';
    bySource.set(src, (bySource.get(src) ?? 0) + r.n);
  }
  const o = orders.rows[0];
  return {
    trackingEnabled: setting.rows[0]?.value === true,
    totals: {
      sessions, visitors: t?.visitors ?? 0, pageViews: views,
      pagesPerSession: sessions > 0 ? views / sessions : null,
      avgSeconds: t?.avg_ms === null || t?.avg_ms === undefined ? null : num(t.avg_ms) / 1000,
    },
    daily: daily.rows.map((r) => ({ day: r.day, sessions: r.sessions, pageViews: r.views })),
    funnel: [
      { step: 'Visits', count: sessions },
      { step: 'Viewed a product', count: productViewSessions.rows[0]?.n ?? 0 },
      { step: 'Added to bag', count: carts.rows[0]?.n ?? 0 },
      { step: 'Placed an order', count: o?.placed ?? 0 },
      { step: 'Paid', count: o?.paid ?? 0 },
    ],
    landingPages: landing.rows.map((r) => ({ page: r.page, sessions: r.n })),
    topPages: top.rows.map((r) => ({ page: r.page, views: r.n })),
    referrers: [...bySource].map(([source, n]) => ({ source, views: n })).sort((a, b) => b.views - a.views).slice(0, 10),
    devices: devices.rows.map((r) => ({ device: r.mobile === true ? 'Mobile' : r.mobile === false ? 'Desktop' : 'Unknown', sessions: r.n })),
    productViews: pv.rows.map((r) => ({ productId: r.product_id, name: r.name, views: r.views, sold: r.sold })),
  };
}

export async function getReportSearch(period: ReportPeriod): Promise<ReportSearch> {
  const db = getDb();
  const { from, to } = bounds(period);
  const [totals, top, zero] = await Promise.all([
    db.execute<{ n: number; terms: number; zero: number; clicked: number }>(sql`
      SELECT count(*)::int AS n, count(DISTINCT lower(trim(term)))::int AS terms,
        count(*) FILTER (WHERE hits = 0)::int AS zero, count(*) FILTER (WHERE results_clicked > 0)::int AS clicked
      FROM search_terms WHERE ts BETWEEN ${from} AND ${to}`),
    db.execute<{ term: string; n: number; avg_hits: string; clicks: number }>(sql`
      SELECT lower(trim(term)) AS term, count(*)::int AS n, avg(hits) AS avg_hits, COALESCE(sum(results_clicked), 0)::int AS clicks
      FROM search_terms WHERE ts BETWEEN ${from} AND ${to} GROUP BY 1 ORDER BY n DESC, term LIMIT 15`),
    db.execute<{ term: string; n: number; last_at: string }>(sql`
      SELECT lower(trim(term)) AS term, count(*)::int AS n, max(ts) AS last_at
      FROM search_terms WHERE hits = 0 AND ts BETWEEN ${from} AND ${to} GROUP BY 1 ORDER BY n DESC, last_at DESC LIMIT 15`),
  ]);
  const t = totals.rows[0];
  const n = t?.n ?? 0;
  return {
    totals: { searches: n, uniqueTerms: t?.terms ?? 0, zeroResults: t?.zero ?? 0, clickRate: n > 0 ? ((t?.clicked ?? 0) / n) * 100 : null },
    topTerms: top.rows.map((r) => ({ term: r.term, searches: r.n, avgResults: num(r.avg_hits), clicks: r.clicks })),
    zeroResultTerms: zero.rows.map((r) => ({ term: r.term, searches: r.n, lastAt: new Date(r.last_at).toISOString() })),
  };
}
