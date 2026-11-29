import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { deriveSessionFields, recordAnalyticsEvents } from './events.ts';
import { maintainAnalyticsPartitions } from './partitions.ts';
import { createTestDatabase, hasTestDatabase } from '../../platform/test/index.ts';
import { getDb } from '../../platform/db/index.ts';

const actor = { sessionId: 'qa-analytics-session', userId: null };

function idFor(iso: string, sequence: number): string {
  const hex = Date.parse(iso).toString(16).padStart(12, '0')
    + String(sequence).padStart(20, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

test('analytics events are recorded once and partitions can be maintained', { skip: !hasTestDatabase() && 'no database' }, async () => {
  const dbTest = await createTestDatabase();
  try {
    const batch = {
      pageViews: [{ id: '01900000-0000-7000-8000-000000000001', page: '/products' }],
      searches: [{ id: '01900000-0000-7000-8000-000000000002', term: 'hoodie', hits: 3 }],
    };
    const first = await recordAnalyticsEvents(actor, batch);
    assert.equal(first.pageViews, 1);
    assert.equal(first.searches, 1);

    const second = await recordAnalyticsEvents(actor, batch);
    assert.equal(second.pageViews, 0);
    assert.equal(second.searches, 0);

    const views = await getDb().execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM page_views WHERE session_id = ${actor.sessionId}`);
    assert.equal(views.rows[0]?.n, 1);

    const session = await getDb().execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM analytics_sessions WHERE session_id = ${actor.sessionId}`);
    assert.equal(session.rows[0]?.n, 1);

    const result = await maintainAnalyticsPartitions(new Date('2026-11-15T00:00:00Z'));
    assert.equal(result.created.length, 4);
    assert.ok(result.created.includes('page_views_2026_11'));

    const again = await maintainAnalyticsPartitions(new Date('2026-11-15T00:00:00Z'));
    assert.equal(again.created.length, 4);
  } finally {
    await dbTest.drop();
  }
});

test('camelCase product, cart and search keys are persisted', { skip: !hasTestDatabase() && 'no database' }, async () => {
  const dbTest = await createTestDatabase();
  try {
    const productId = '01900000-0000-7000-8000-000000000011';
    const cartId = '01900000-0000-7000-8000-000000000012';
    await getDb().execute(sql`INSERT INTO products (id, sku, name, slug, price) VALUES (${productId}, 'QA-PV', 'QA Product', 'qa-product', 100)`);
    await getDb().execute(sql`INSERT INTO carts (id, session_id) VALUES (${cartId}, 'qa-cart-session')`);
    const result = await recordAnalyticsEvents(actor, {
      productViews: [{ id: '01900000-0000-7000-8000-000000000013', productId }],
      cartEvents: [
        { id: '01900000-0000-7000-8000-000000000014', cartId, eventType: 'item_added', payload: { qty: 1 } },
        { id: '01900000-0000-7000-8000-000000000016', cartId, eventType: 'cart_viewed' },
      ],
      searches: [{ id: '01900000-0000-7000-8000-000000000015', term: 'qa', hits: 2, resultsClicked: 1 }],
    });
    assert.equal(result.productViews, 1);
    assert.equal(result.cartEvents, 2);
    assert.equal(result.searches, 1);
    const productRows = await getDb().execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM product_views WHERE product_id = ${productId}::uuid`);
    const cartRows = await getDb().execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM cart_events WHERE cart_id = ${cartId}::uuid AND event_type IN ('item_added', 'cart_viewed')`);
    const searchRows = await getDb().execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM search_terms WHERE results_clicked = 1`);
    assert.equal(productRows.rows[0]?.n, 1);
    assert.equal(cartRows.rows[0]?.n, 2);
    assert.equal(searchRows.rows[0]?.n, 1);
  } finally {
    await dbTest.drop();
  }
});

test('deriveSessionFields folds heartbeat/exit events into the session summary', () => {
  const derived = deriveSessionFields([
    { id: idFor('2026-11-20T10:00:00Z', 1), page: '/', eventKind: 'pageview' },
    { id: idFor('2026-11-20T10:05:00Z', 2), page: '/shop', eventKind: 'heartbeat', device: { mobile: true } },
    { id: idFor('2026-11-20T10:09:00Z', 3), page: '/shop', eventKind: 'heartbeat' },
    { id: idFor('2026-11-20T10:10:00Z', 4), page: '/checkout', exited: true, device: { mobile: false } },
  ]);
  assert.deepEqual(derived.pages, ['/', '/shop', '/checkout']);
  assert.equal(derived.exitPage, '/checkout');
  assert.deepEqual(derived.device, { mobile: false });
  assert.equal(derived.endedAt, new Date('2026-11-20T10:10:00Z').toISOString());
  assert.equal(derived.lastSeenAt, new Date('2026-11-20T10:10:00Z').toISOString());
});

test('deriveSessionFields keeps the later-timestamp exit when events arrive out of order', () => {
  const derived = deriveSessionFields([
    { id: idFor('2026-11-20T10:00:00Z', 1), page: '/early', exited: true },
    { id: idFor('2026-11-20T10:10:00Z', 2), page: '/late', exited: true },
    { id: idFor('2026-11-20T10:05:00Z', 3), page: '/stale', exited: true },
  ]);
  assert.equal(derived.exitPage, '/late');
  assert.equal(derived.endedAt, new Date('2026-11-20T10:10:00Z').toISOString());
});

test('deriveSessionFields leaves exit fields empty when no event exited', () => {
  const derived = deriveSessionFields([
    { id: idFor('2026-11-20T10:00:00Z', 1), page: '/' },
  ]);
  assert.deepEqual(derived.pages, ['/']);
  assert.equal(derived.exitPage, null);
  assert.equal(derived.device, null);
  assert.equal(derived.endedAt, null);
  assert.equal(derived.lastSeenAt, new Date('2026-11-20T10:00:00Z').toISOString());
  assert.deepEqual(deriveSessionFields([]), {
    pages: [], exitPage: null, device: null, endedAt: null, lastSeenAt: null,
  });
});

test('heartbeat and exit events populate analytics_sessions summary columns', { skip: !hasTestDatabase() && 'no database' }, async () => {
  const dbTest = await createTestDatabase();
  const sessionActor = { sessionId: 'qa-analytics-summary-session', userId: null };
  try {
    const firstBatch = {
      pageViews: [
        { id: idFor('2026-11-20T10:00:00Z', 1), page: '/', eventKind: 'pageview' as const },
        { id: idFor('2026-11-20T10:05:00Z', 2), page: '/shop', eventKind: 'heartbeat' as const, durationMs: 300000, device: { mobile: true } },
      ],
    };
    assert.equal((await recordAnalyticsEvents(sessionActor, firstBatch)).pageViews, 2);

    const exitBatch = {
      pageViews: [
        { id: idFor('2026-11-20T10:10:00Z', 3), page: '/checkout', eventKind: 'heartbeat' as const, exited: true, device: { mobile: false } },
      ],
    };
    assert.equal((await recordAnalyticsEvents(sessionActor, exitBatch)).pageViews, 1);

    await recordAnalyticsEvents(sessionActor, exitBatch);

    const { rows } = await getDb().execute<{
      pages: string[]; exit_page: string | null; device: Record<string, unknown> | null;
      ended_at: Date | null; last_seen_at: Date;
    }>(sql`
      SELECT pages, exit_page, device, ended_at, last_seen_at
      FROM analytics_sessions WHERE session_id = ${sessionActor.sessionId}`);
    const row = rows[0];
    assert.ok(row);
    assert.deepEqual([...row.pages].sort(), ['/', '/checkout', '/shop']);
    assert.equal(row.exit_page, '/checkout');
    assert.deepEqual(row.device, { mobile: false });
    assert.equal(new Date(row.ended_at!).toISOString(), '2026-11-20T10:10:00.000Z');
    assert.equal(new Date(row.last_seen_at).toISOString(), '2026-11-20T10:10:00.000Z');

    const views = await getDb().execute<{
      page: string; device: Record<string, unknown> | null;
      event_kind: string; duration_ms: number | null;
    }>(sql`
      SELECT page, device, event_kind, duration_ms FROM page_views
      WHERE session_id = ${sessionActor.sessionId} ORDER BY ts`);
    assert.deepEqual(views.rows.map((v) => v.page), ['/', '/shop', '/checkout']);
    assert.deepEqual(views.rows[1]?.device, { mobile: true });
    assert.deepEqual(views.rows[2]?.device, { mobile: false });
    assert.deepEqual(views.rows.map((v) => v.event_kind), ['pageview', 'heartbeat', 'heartbeat']);
    assert.equal(views.rows[1]?.duration_ms, 300000);
  } finally {
    await dbTest.drop();
  }
});
