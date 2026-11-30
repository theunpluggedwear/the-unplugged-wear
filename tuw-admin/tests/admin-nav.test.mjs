import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NAV_GROUPS,
  activeNavItem,
  getActiveGroupForPath,
  visibleFooterItems,
  visibleNavGroups,
} from '../src/lib/admin-nav.ts';

test('all four sections are defined with reachable items', () => {
  assert.deepEqual(NAV_GROUPS.map((group) => group.key), ['core', 'operations', 'merchandise', 'system']);
  assert.ok(NAV_GROUPS.every((group) => group.items.length > 0));
  assert.equal(new Set(NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href))).size,
    NAV_GROUPS.flatMap((group) => group.items).length);
});

test('permission filtering hides unavailable links and empty sections', () => {
  const groups = visibleNavGroups(['order.view']);
  assert.deepEqual(groups.map((group) => group.key), ['core', 'operations', 'merchandise', 'system']);
  // Every staff member gets their own notifications.
  assert.deepEqual(groups[3].items.map((item) => item.label), ['Notifications']);
  assert.deepEqual(groups[0].items.map((item) => item.label), ['Dashboard', 'Orders', 'Products']);
  assert.deepEqual(groups[2].items.map((item) => item.label), ['Collections', 'Categories']);
  assert.deepEqual(visibleNavGroups([]).map((group) => group.key), ['core', 'merchandise', 'system']);
  assert.deepEqual(visibleFooterItems([]).map((item) => item.label), ['Log out']);
});

test('active group resolves from the current path', () => {
  assert.equal(getActiveGroupForPath('/dashboard'), 'core');
  assert.equal(getActiveGroupForPath('/products/new'), 'core');
  assert.equal(getActiveGroupForPath('/products/categories'), 'merchandise');
  assert.equal(getActiveGroupForPath('/shipments'), 'operations');
  assert.equal(getActiveGroupForPath('/content/navigation'), 'merchandise');
  assert.equal(getActiveGroupForPath('/notifications'), 'system');
  assert.equal(getActiveGroupForPath('/unknown'), null);
});

test('the most specific entry wins for the page title', () => {
  assert.equal(activeNavItem('/products/reviews', ['product.update']).label, 'Reviews');
  assert.equal(activeNavItem('/products/123', []).label, 'Products');
  assert.equal(activeNavItem('/settings/attributes', ['settings.manage']).label, 'Settings');
  assert.equal(activeNavItem('/nowhere', []), null);
});

test('badges point at real counts, never fixed text', () => {
  for (const item of NAV_GROUPS.flatMap((g) => g.items)) {
    if (item.badge) assert.ok(['ordersToConfirm', 'fulfilmentIssues'].includes(item.badge.count), item.href);
  }
});
