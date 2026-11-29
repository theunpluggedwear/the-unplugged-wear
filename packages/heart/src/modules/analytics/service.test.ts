import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import {
  conversionRateFor, DASHBOARD_REVENUE_METRIC, getDashboardKpis, getReportTraffic,
  percentDelta, REPORT_REVENUE_METRIC, rollupDaily, shiftWindow, toKpiSeries,
} from './service.ts';
import { createTestDatabase, hasTestDatabase } from '../../platform/test/index.ts';
import { getDb } from '../../platform/db/index.ts';

test('percentDelta is signed, stable at zero and guarded against division by zero', () => {
  assert.equal(percentDelta(120, 100), 20);
  assert.equal(percentDelta(80, 100), -20);
  assert.equal(percentDelta(100, 100), 0);
  assert.equal(percentDelta(100, 0), 0);
  assert.equal(percentDelta(0, 0), 0);
  assert.equal(percentDelta(Number.NaN, 100), Number.NaN);
});

test('shiftWindow returns the equal-length window immediately before the selected one', () => {
  const from = new Date('2026-11-16T00:00:00+05:30');
  const to = new Date('2026-11-22T23:59:59+05:30');
  const prev = shiftWindow(from, to);
  assert.equal(prev.from?.toISOString(), new Date('2026-11-09T00:00:00+05:30').toISOString());
  assert.equal(prev.to?.toISOString(), new Date('2026-11-15T23:59:59+05:30').toISOString());
  const days = Math.floor(((prev.to?.getTime() ?? 0) - (prev.from?.getTime() ?? 0)) / 86400000) + 1;
  assert.equal(days, 7);
});

test('shiftWindow leaves an unfiltered range unfiltered', () => {
  assert.deepEqual(shiftWindow(null, null), { from: null, to: null });
  assert.deepEqual(shiftWindow(new Date('2026-11-16T00:00:00+05:30'), null), { from: null, to: null });
});

test('shiftWindow handles a single-day range', () => {
  const from = new Date('2026-11-22T00:00:00+05:30');
  const to = new Date('2026-11-22T23:59:59+05:30');
  const prev = shiftWindow(from, to);
  assert.equal(prev.from?.toISOString(), new Date('2026-11-21T00:00:00+05:30').toISOString());
  assert.equal(prev.to?.toISOString(), new Date('2026-11-21T23:59:59+05:30').toISOString());
});

test('toKpiSeries derives all four series from daily rows in ascending order', () => {
  const rows = [
    { revenue: '2000', conversions: 2, unique_visitors: 100, page_views: 500 },
    { revenue: '1000', conversions: 1, unique_visitors: 50, page_views: 200 },
  ];
  const series = toKpiSeries(rows);
  assert.deepEqual(series.revenue, [1000, 2000]);
  assert.deepEqual(series.orders, [1, 2]);
  assert.deepEqual(series.averageOrder, [1000, 1000]);
  assert.deepEqual(series.conversion, [2, 2]);
});

test('toKpiSeries guards zero denominators and caps at seven points', () => {
  const rows = Array.from({ length: 9 }, () => ({
    revenue: '500', conversions: 0, unique_visitors: 0, page_views: 0,
  }));
  const series = toKpiSeries(rows);
  assert.equal(series.revenue.length, 7);
  assert.ok(series.revenue.every((v) => v === 500));
  assert.ok(series.orders.every((v) => v === 0));
  assert.ok(series.averageOrder.every((v) => v === 0));
  assert.ok(series.conversion.every((v) => v === 0));
});

test('toKpiSeries falls back to page views when unique visitors are missing', () => {
  const series = toKpiSeries([{ revenue: '900', conversions: 3, unique_visitors: 0, page_views: 60 }]);
  assert.deepEqual(series.conversion, [5]);
});

test('conversionRateFor uses the same rule for both windows and guards zero sessions', () => {
  assert.equal(conversionRateFor(1, 2), 50);
  assert.equal(conversionRateFor(1, 1), 100);
  assert.equal(conversionRateFor(1, 0), 0);
  assert.equal(conversionRateFor(0, 0), 0);
});

test('dashboard and report revenue metrics are labelled as different definitions', () => {
  assert.equal(DASHBOARD_REVENUE_METRIC.key, 'netCapturedRevenue');
  assert.equal(REPORT_REVENUE_METRIC.key, 'paidOrderValue');
  assert.notEqual(DASHBOARD_REVENUE_METRIC.label, REPORT_REVENUE_METRIC.label);
  assert.match(DASHBOARD_REVENUE_METRIC.description, /captured payments minus refunds/i);
  assert.match(REPORT_REVENUE_METRIC.description, /gross|not deducted/i);
});

test('dashboard KPI session counts and conversion deltas respect the selected windows', { skip: !hasTestDatabase() && 'no database' }, async () => {
  const dbTest = await createTestDatabase();
  try {
    const db = getDb();
    const starts = [
      '2026-11-18T09:00:00Z', // current window
      '2026-11-10T09:00:00Z', // previous window
      '2026-11-11T09:00:00Z', // previous window
      '2026-06-01T09:00:00Z', // out of range
    ];
    for (const [index, at] of starts.entries()) {
      await db.execute(sql`
        INSERT INTO analytics_sessions (id, session_id, started_at, last_seen_at)
        VALUES (gen_random_uuid(), ${`qa-window-${index}`}, ${at}::timestamptz, ${at}::timestamptz)`);
    }
    await db.execute(sql`
      INSERT INTO daily_stats (id, date, conversions, unique_visitors, page_views, revenue)
      VALUES (gen_random_uuid(), '2026-11-18'::date, 1, 1, 10, 100),
             (gen_random_uuid(), '2026-11-10'::date, 1, 2, 20, 200)`);

    const ranged = await getDashboardKpis({ from: '2026-11-16', to: '2026-11-22' });
    assert.equal(ranged.conversionRate, 100); // 1 conversion / 1 in-window session
    assert.equal(ranged.deltas.conversion, 100); // previous = 1 / 2 sessions = 50%
    assert.equal(ranged.netCapturedRevenue, ranged.revenueToday);
    assert.equal(ranged.revenueMetric.key, 'netCapturedRevenue');

    const unfiltered = await getDashboardKpis();
    assert.equal(unfiltered.conversionRate, 50); // 2 conversions / all 4 sessions
    assert.equal(unfiltered.deltas.conversion, 0); // no range -> equal windows
  } finally {
    await dbTest.drop();
  }
});

test('rollupDaily fills exits_by_page and the report reads exits and referrers', { skip: !hasTestDatabase() && 'no database' }, async () => {
  const dbTest = await createTestDatabase();
  try {
    const db = getDb();
    await db.execute(sql`
      INSERT INTO page_views (id, session_id, page, referrer, exited, ts)
      VALUES
        (gen_random_uuid(), 'qa-rollup-1', '/shop', NULL, true, current_date + time '10:00:00'),
        (gen_random_uuid(), 'qa-rollup-2', '/shop', NULL, true, current_date + time '10:05:00'),
        (gen_random_uuid(), 'qa-rollup-3', '/checkout', NULL, true, current_date + time '10:10:00'),
        (gen_random_uuid(), 'qa-rollup-4', '/', 'https://example.com/journal', false, current_date + time '09:00:00')`);

    assert.equal(await rollupDaily(), 1);
    const { rows } = await db.execute<{ exits_by_page: Record<string, number> }>(sql`
      SELECT exits_by_page FROM daily_stats WHERE date = current_date`);
    assert.deepEqual(rows[0]?.exits_by_page, { '/shop': 2, '/checkout': 1 });

    const traffic = await getReportTraffic();
    assert.deepEqual(traffic.exitPages, [
      { page: '/shop', exits: 2 }, { page: '/checkout', exits: 1 },
    ]);
    assert.deepEqual(traffic.referrers, [
      { referrer: 'https://example.com/journal', views: 1 },
    ]);
  } finally {
    await dbTest.drop();
  }
});
