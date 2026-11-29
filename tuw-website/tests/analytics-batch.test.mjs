import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createAnalyticsBeacon } from '../src/storefront/lib/analytics-core.ts';
import { uuidv7 } from '../src/storefront/lib/analytics-id.ts';

const CART_ID = '01990e50-9c1a-7def-b681-2b7a3f4b1c22';
const PRODUCT_ID = '01990e51-2b3c-7def-b681-2b7a3f4b1c22';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function recordingBeacon(options = {}) {
  const batches = [];
  const beacon = createAnalyticsBeacon({
    transport: (batch) => {
      batches.push(batch);
      return true;
    },
    ...options,
  });
  return { beacon, batches };
}

describe('analytics beacon batching', () => {
  test('flushes exactly 50 events per batch', () => {
    const { beacon, batches } = recordingBeacon();
    for (let i = 0; i < 50; i += 1) beacon.emitPageView(`/page-${i}`, 'https://example.com');
    assert.equal(batches.length, 1);
    assert.equal(batches[0].pageViews.length, 50);
    assert.equal(beacon.pendingCount, 0);

    beacon.emitPageView('/page-50');
    assert.equal(batches.length, 1);
    assert.equal(beacon.pendingCount, 1);
    beacon.flush();
    assert.equal(batches.length, 2);
    assert.equal(batches[1].pageViews.length, 1);
  });

  test('groups different event kinds into one batch', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.setCartId(CART_ID);
    beacon.emitPageView('/products/hoodie', 'https://example.com');
    beacon.emitProductView(PRODUCT_ID);
    beacon.emitCartEvent('item_added', { productId: PRODUCT_ID, qty: 1 });
    beacon.flush();
    assert.deepEqual(Object.keys(batches[0]).sort(), ['cartEvents', 'pageViews', 'productViews']);
    assert.equal(batches[0].productViews[0].productId, PRODUCT_ID);
    assert.equal(batches[0].cartEvents[0].cartId, CART_ID);
    assert.equal(batches[0].pageViews[0].page, '/products/hoodie');
  });

  test('drops repeat ids so a re-flush cannot double count', () => {
    const { beacon, batches } = recordingBeacon();
    const event = { id: uuidv7(), page: '/repeat' };
    beacon.enqueue({ kind: 'pageViews', event });
    beacon.enqueue({ kind: 'pageViews', event });
    beacon.flush();
    assert.equal(batches.length, 1);
    assert.equal(batches[0].pageViews.length, 1);
  });

  test('skips invalid product and cart ids instead of inventing placeholders', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.emitProductView('a-slug-not-an-id');
    beacon.setCartId('not-a-uuid');
    beacon.emitCartEvent('item_added', { qty: 1 });
    beacon.flush();
    assert.equal(batches.length, 0);
    assert.equal(beacon.pendingCount, 1);
  });

  test('holds cart events until the real cart id arrives, then sends them with it', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.emitCartEvent('item_removed', { productId: PRODUCT_ID, qty: 0 });
    assert.equal(batches.length, 0);
    assert.equal(beacon.pendingCount, 1);
    beacon.setCartId(CART_ID);
    beacon.flush();
    assert.equal(batches[0].cartEvents.length, 1);
    assert.equal(batches[0].cartEvents[0].cartId, CART_ID);
    assert.equal(batches[0].cartEvents[0].eventType, 'item_removed');
  });

  test('held cart events are sent as soon as a real cart id arrives', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.emitCartEvent('item_added', { productId: PRODUCT_ID, qty: 1 });
    assert.equal(batches.length, 0);
    assert.equal(beacon.pendingCount, 1);
    beacon.setCartId(CART_ID);
    assert.equal(batches.length, 1);
    assert.equal(batches[0].cartEvents.length, 1);
    assert.equal(batches[0].cartEvents[0].cartId, CART_ID);
    assert.equal(beacon.pendingCount, 0);
  });

  test('a missing or invalid cart id clears held events instead of replaying them later', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.emitCartEvent('item_added', { productId: PRODUCT_ID, qty: 1 });
    assert.equal(beacon.pendingCount, 1);
    beacon.setCartId(null);
    assert.equal(beacon.pendingCount, 0);
    beacon.emitCartEvent('item_removed', { qty: 0 });
    beacon.setCartId('not-a-uuid');
    assert.equal(beacon.pendingCount, 0);
    beacon.setCartId(CART_ID);
    assert.equal(batches.length, 0);
    assert.equal(beacon.pendingCount, 0);
  });

  test('warns when the held-event cap drops a cart event', () => {
    const originalWarn = console.warn;
    const warnings = [];
    console.warn = (...args) => warnings.push(args.join(' '));
    try {
      const { beacon, batches } = recordingBeacon({ batchSize: 2 });
      beacon.emitCartEvent('item_added', { productId: PRODUCT_ID, qty: 1 });
      beacon.emitCartEvent('item_removed', { qty: 0 });
      beacon.emitCartEvent('qty_changed', { qty: 3 });
      assert.equal(warnings.length, 1);
      assert.match(warnings[0], /Dropped cart event 'qty_changed'/);
      assert.match(warnings[0], /already held/);
      beacon.setCartId(CART_ID);
      assert.equal(batches.length, 1);
      assert.equal(batches[0].cartEvents.length, 2);
      assert.equal(batches[0].cartEvents.some((event) => event.eventType === 'qty_changed'), false);
    } finally {
      console.warn = originalWarn;
    }
  });

  test('a valid id does not replay held events twice across repeated setCartId calls', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.emitCartEvent('cart_viewed');
    beacon.setCartId(CART_ID);
    beacon.setCartId(CART_ID);
    assert.equal(batches.length, 1);
    assert.equal(batches[0].cartEvents.length, 1);
  });

  test('flushes on the interval and on pagehide, and removes the listener on stop', async () => {
    const originalWindow = globalThis.window;
    const listeners = new Map();
    globalThis.window = {
      addEventListener: (name, handler) => listeners.set(name, handler),
      removeEventListener: (name) => listeners.delete(name),
    };
    try {
      const { beacon, batches } = recordingBeacon({ flushIntervalMs: 15 });
      beacon.start();
      beacon.emitPageView('/timed');
      await sleep(60);
      assert.equal(batches.length, 1);
      beacon.emitPageView('/leaving');
      listeners.get('pagehide')();
      assert.equal(batches.length, 2);
      beacon.stop();
      assert.equal(listeners.size, 0);
    } finally {
      if (originalWindow === undefined) delete globalThis.window;
      else globalThis.window = originalWindow;
    }
  });

  test('carries a device object without altering other page view fields', () => {
    const { beacon, batches } = recordingBeacon();
    const device = { ua: 'Mozilla/5.0', mobile: true };
    beacon.emitPageView('/device', 'https://example.com', { device });
    beacon.flush();
    assert.deepEqual(batches[0].pageViews[0].device, device);
    assert.equal(batches[0].pageViews[0].page, '/device');
    assert.equal(batches[0].pageViews[0].referrer, 'https://example.com');
  });

  test('never puts contact details into the payload', () => {
    const { beacon, batches } = recordingBeacon();
    beacon.setCartId(CART_ID);
    beacon.emitCartEvent('item_added', { productId: PRODUCT_ID, qty: 1 });
    beacon.flush();
    const body = JSON.stringify(batches[0]);
    assert.equal(/@|\+91\d{10}/.test(body), false);
  });
});

describe('analytics transport', () => {
  test('prefers navigator.sendBeacon when it accepts the payload', async () => {
    const originalFetch = globalThis.fetch;
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const calls = [];
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { sendBeacon: (url, body) => { calls.push({ url, body }); return true; } },
    });
    globalThis.fetch = () => { throw new Error('fetch must not be called'); };
    try {
      const { beacon } = recordingBeacon();
      const fresh = createAnalyticsBeacon();
      fresh.emitPageView('/beacon');
      fresh.flush();
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, '/api/events');
      assert.equal(JSON.parse(await calls[0].body.text()).pageViews[0].page, '/beacon');
      beacon.flush();
    } finally {
      globalThis.fetch = originalFetch;
      if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
      else delete globalThis.navigator;
    }
  });

  test('falls back to a same-origin keepalive fetch without retrying failures', async () => {
    const originalFetch = globalThis.fetch;
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const calls = [];
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { sendBeacon: () => false },
    });
    globalThis.fetch = async (...args) => {
      calls.push(args);
      throw new Error('offline');
    };
    try {
      const fresh = createAnalyticsBeacon();
      fresh.emitPageView('/fetch');
      fresh.flush();
      await sleep(0);
      assert.equal(calls.length, 1);
      assert.equal(calls[0][0], '/api/events');
      assert.equal(calls[0][1].method, 'POST');
      assert.equal(calls[0][1].keepalive, true);
      assert.equal(calls[0][1].credentials, 'same-origin');
      assert.equal(JSON.parse(calls[0][1].body).pageViews[0].page, '/fetch');
    } finally {
      globalThis.fetch = originalFetch;
      if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
      else delete globalThis.navigator;
    }
  });
});
