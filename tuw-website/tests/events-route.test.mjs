import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eventSchema } from '../src/app/api/events/schema.ts';
import { uuidv7 } from '../src/storefront/lib/analytics-id.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const newId = () => uuidv7();

function validPayload() {
  return {
    pageViews: [{
      id: newId(),
      page: '/products/hoodie',
      referrer: 'https://example.com',
      device: { ua: 'Mozilla/5.0', mobile: false },
    }],
    productViews: [{ id: newId(), productId: newId() }],
    cartEvents: [{ id: newId(), cartId: newId(), eventType: 'item_added', payload: { qty: 1 } }],
    searches: [{ id: newId(), term: 'hoodie', hits: 3 }],
  };
}

function tsFor(eventId) {
  return new Date(Number.parseInt(eventId.replace(/-/g, '').slice(0, 12), 16)).toISOString();
}

describe('/api/events payload validation', () => {
  test('accepts a full batch including the device object', () => {
    const parsed = eventSchema.safeParse(validPayload());
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.deepEqual(parsed.data.pageViews[0].device, { ua: 'Mozilla/5.0', mobile: false });
    assert.equal(parsed.data.cartEvents[0].eventType, 'item_added');
  });

  test('accepts a single page view without a device hint', () => {
    const parsed = eventSchema.safeParse({ pageViews: [{ id: newId(), page: '/' }] });
    assert.equal(parsed.success, true);
  });

  test('rejects an empty or absent batch', () => {
    for (const payload of [{}, { pageViews: [] }, undefined]) {
      assert.equal(eventSchema.safeParse(payload).success, false);
    }
  });

  test('rejects non-UUID ids, invalid event types and negative hit counts', () => {
    assert.equal(eventSchema.safeParse({ pageViews: [{ id: 'slug', page: '/' }] }).success, false);
    assert.equal(eventSchema.safeParse({ productViews: [{ id: newId(), productId: 'slug' }] }).success, false);
    assert.equal(eventSchema.safeParse({ cartEvents: [{ id: newId(), cartId: newId(), eventType: 'clicked' }] }).success, false);
    assert.equal(eventSchema.safeParse({ searches: [{ id: newId(), term: 'tee', hits: -1 }] }).success, false);
    assert.equal(eventSchema.safeParse({ pageViews: [{ id: newId(), page: '' }] }).success, false);
  });

  test('caps each array at 50 events and oversized device hints', () => {
    const event = { id: newId(), page: '/' };
    assert.equal(eventSchema.safeParse({ pageViews: Array.from({ length: 51 }, () => ({ ...event, id: newId() })) }).success, false);
    assert.equal(eventSchema.safeParse({
      pageViews: [{ id: newId(), page: '/', device: { ua: 'x'.repeat(600) } }],
    }).success, false);
  });

  test('an event id and its derived timestamp form one stable dedupe key on retry', () => {
    const payload = { pageViews: [{ id: newId(), page: '/retry' }] };
    const first = eventSchema.parse(payload);
    const retry = eventSchema.parse(payload);
    const keyOf = (view) => `${view.id}|${tsFor(view.id)}`;
    const eventKey = keyOf(first.pageViews[0]);
    assert.equal(eventKey, keyOf(retry.pageViews[0]));
    assert.notEqual(eventKey, keyOf({ id: newId(), page: '/other' }));
  });
});

describe('/api/events route invariants', () => {
  const route = readFileSync(join(root, 'src/app/api/events/route.ts'), 'utf8');
  const writePath = join(root, '../packages/heart/src/modules/analytics/events.ts');

  test('validates before resolving the session or spending rate limit', () => {
    assert.ok(route.indexOf('eventSchema.safeParse') < route.indexOf('session.resolveContext()'));
    assert.ok(route.indexOf('eventSchema.safeParse') < route.indexOf('hitRateLimit('));
  });

  test('checks the analytics opt-in before session or rate-limit writes', () => {
    const gate = route.indexOf('await getStorefrontSettings()');
    assert.ok(gate > -1);
    assert.ok(gate < route.indexOf('session.resolveContext()'));
    assert.ok(gate < route.indexOf('hitRateLimit('));
    assert.ok(route.includes('!settings.analyticsEnabled'));
  });

  test('keeps the 300/10min per-IP and 100/10min per-session limits', () => {
    assert.ok(route.includes("hitRateLimit('analytics.ingest'"));
    assert.ok(route.includes('{ key: ip, max: 300, windowSeconds: 600 }'));
    assert.ok(route.includes('max: 100, windowSeconds: 600'));
    assert.ok(route.includes("error.code === 'RATE_LIMITED'"));
    assert.ok(route.includes('status: 429'));
  });

  test('writes are deduplicated by id and timestamp, not by retry count', () => {
    const writer = readFileSync(writePath, 'utf8');
    assert.ok(writer.includes('ON CONFLICT (id, ts) DO NOTHING'));
  });
});
