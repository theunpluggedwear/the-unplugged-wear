import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const actionsSource = readFileSync(new URL('../src/server/cart-actions.ts', import.meta.url), 'utf8');
const bagSource = readFileSync(new URL('../src/storefront/lib/bag.ts', import.meta.url), 'utf8');
const drawerSource = readFileSync(new URL('../src/storefront/mocks/store.tsx', import.meta.url), 'utf8');

const mutatingActions = [
  'addToBagAction',
  'setBagQtyAction',
  'changeBagVariantAction',
  'removeFromBagAction',
  'clearBagAction',
  'approveBagPreviewAction',
];

describe('cart mutation result contract', () => {
  test('every mutating action returns the cart id with its lines', () => {
    for (const name of mutatingActions) {
      const start = actionsSource.indexOf(`export const ${name}`);
      assert.notEqual(start, -1, `missing action ${name}`);
      const next = actionsSource.indexOf('export const ', start + 1);
      const body = actionsSource.slice(start, next === -1 ? undefined : next);
      assert.match(body, /return \{ cartId: view\.id, lines: view\.lines \};/, name);
    }
  });

  test('bag mutations adopt the server cart id and server lines', () => {
    assert.match(bagSource, /const server = result\.data\.lines\.map\(toItem\);/);
    assert.match(bagSource, /setCartId\(result\.data\.cartId \?\? null\);/);
    assert.match(bagSource, /result\.data\.lines\.find\(/);
    assert.doesNotMatch(bagSource, /cart\.length > 0 && cartId === null/);
  });

  test('drawer opens carry a trackView flag and add-to-cart auto-open opts out', () => {
    assert.match(drawerSource, /setIsCartDrawerOpen: \(open: boolean, trackView\?: boolean\) => void;/);
    assert.match(drawerSource, /const setIsCartDrawerOpen = \(open: boolean, trackView = false\)/);
    assert.match(drawerSource, /setIsCartDrawerOpen\(true, false\);/);
  });
});
