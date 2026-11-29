import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_ID_STORAGE_KEY,
  clearClientId,
  getClientId,
  isUuid,
  uuidv7,
} from '../src/storefront/lib/analytics-id.ts';

describe('analytics UUIDv7 helper', () => {
  test('generates a canonical v7 UUID with the RFC 9562 version and variant bits', () => {
    const id = uuidv7();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    assert.equal(id[14], '7');
    assert.ok(['8', '9', 'a', 'b'].includes(id[19]));
    assert.equal(isUuid(id), true);
  });

  test('embeds the supplied timestamp in the leading 48 bits', () => {
    const now = Date.UTC(2026, 10, 29, 6, 30, 15, 123);
    const id = uuidv7(now);
    assert.equal(id.replace(/-/g, '').slice(0, 12), now.toString(16).padStart(12, '0'));
  });

  test('generates unique ids in bulk', () => {
    const ids = new Set(Array.from({ length: 2000 }, () => uuidv7()));
    assert.equal(ids.size, 2000);
  });

  test('rejects slugs, empty values and malformed ids', () => {
    for (const value of ['hoodie-slate-xl', '', '12345', null, undefined, 42, {}]) {
      assert.equal(isUuid(value), false);
    }
  });

  test('keeps one stable client id in localStorage and clears it on reset', () => {
    const originalWindow = globalThis.window;
    const storage = new Map();
    globalThis.window = {
      localStorage: {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => storage.delete(key),
      },
    };
    try {
      const first = getClientId();
      assert.equal(isUuid(first), true);
      assert.equal(getClientId(), first);
      assert.equal(storage.get(CLIENT_ID_STORAGE_KEY), first);
      clearClientId();
      assert.equal(storage.has(CLIENT_ID_STORAGE_KEY), false);
      assert.equal(isUuid(getClientId()), true);
    } finally {
      if (originalWindow === undefined) delete globalThis.window;
      else globalThis.window = originalWindow;
    }
  });
});
