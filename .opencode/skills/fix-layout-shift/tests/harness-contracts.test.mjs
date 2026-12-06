/**
 * Regression checks for the fix-layout-shift harness itself.
 *
 * Run with: node --test .opencode/skills/fix-layout-shift/tests/harness-contracts.test.mjs
 *
 * Two contracts are pinned here, both of which broke before:
 *
 *   1. Route filtering is EXACT path matching. The original matcher was
 *      `p === flags.routes || p.includes(flags.routes)`, so `--routes=/`
 *      selected every route in the config (every path contains a slash) and
 *      the operator silently ran the entire storefront matrix instead of the
 *      homepage. Homepage, nested routes, dynamic product paths and
 *      comma-separated lists must all select exactly what was asked for, and
 *      an unmatched filter must select nothing rather than everything.
 *
 *   2. The reported CLS is the session-window maximum, not the sum of every
 *      layout-shift entry. Summing inflates the score on any page with more
 *      than one shift cluster.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// tests -> fix-layout-shift -> skills -> .opencode -> repo root
const REPO_ROOT = path.resolve(here, '..', '..', '..', '..');
const harnessPath = path.join(REPO_ROOT, '.opencode', 'skills', 'fix-layout-shift', 'scripts', 'shifts.cjs');

// shift.cjs is CommonJS; require() it so the exported pure helpers are used directly.
const harness = createRequire(import.meta.url)(harnessPath);

const cfg = {
  name: 'storefront',
  widths: [390, 1440],
  routes: [
    { path: '/' },
    { path: '/shop' },
    { path: '/cart' },
    { path: '/checklist' },
    { path: '/about' },
    { path: '/collections' },
    { path: '/collections/everyday-tees' },
    { path: '/products/everyday-pullover-hoodie' },
    { path: '/account' },
    { path: '/account/orders' },
  ],
  flows: [
    { name: 'pdp-add-to-bag', route: '/products/everyday-pullover-hoodie', steps: [] },
    { name: 'search-filter', route: '/shop', steps: [] },
  ],
};

const pick = (flags) =>
  harness.selectEntries(cfg, flags).map((e) => `${e.entry.path}@${e.width}`);

describe('route filter', () => {
  it('records every route and width when no filter is supplied', () => {
    const entries = pick({});
    assert.equal(entries.length, (cfg.routes.length + cfg.flows.length) * cfg.widths.length);
    assert.ok(entries.includes('/shop@390'));
    assert.ok(entries.includes('/account/orders@1440'));
  });

  it('selects only the homepage for --routes=/', () => {
    // the regression: `/` used to match every path
    assert.deepEqual(pick({ routes: '/' }), ['/@390', '/@1440']);
  });

  it('selects only the requested route for --routes=/shop', () => {
    assert.deepEqual(pick({ routes: '/shop' }), ['/shop@390', '/shop@1440',
      '/shop@390', '/shop@1440']);
  });

  it('selects nested routes exactly, not by prefix', () => {
    assert.deepEqual(pick({ routes: '/collections' }), ['/collections@390', '/collections@1440']);
    assert.deepEqual(pick({ routes: '/collections/everyday-tees' }),
      ['/collections/everyday-tees@390', '/collections/everyday-tees@1440']);
  });

  it('selects a dynamic product path exactly', () => {
    assert.deepEqual(pick({ routes: '/products/everyday-pullover-hoodie' }), [
      '/products/everyday-pullover-hoodie@390',
      '/products/everyday-pullover-hoodie@1440',
      '/products/everyday-pullover-hoodie@390',
      '/products/everyday-pullover-hoodie@1440',
    ]);
  });

  it('selects a comma-separated list, once per route', () => {
    const got = pick({ routes: '/cart,/checklist' });
    assert.deepEqual(got, ['/cart@390', '/cart@1440', '/checklist@390', '/checklist@1440']);
  });

  it('trims whitespace and drops empty fragments', () => {
    assert.deepEqual(pick({ routes: ' /cart , /checklist ' }),
      ['/cart@390', '/cart@1440', '/checklist@390', '/checklist@1440']);
  });

  it('selects nothing for an unmatched filter, so the run fails loudly', () => {
    assert.deepEqual(pick({ routes: '/does-not-exist' }), []);
  });

  it('honours a single-width override', () => {
    assert.deepEqual(pick({ routes: '/cart', width: '390' }), ['/cart@390']);
  });
});

describe('session-window CLS', () => {
  const mk = (value, at) => ({ value, at });

  it('takes the max session window, not the total', () => {
    // three clusters 10s apart: one window each
    const cls = harness.sessionWindowCls([mk(0.1, 0), mk(0.05, 5000),
      mk(0.2, 10000)]);
    assert.equal(cls, 0.2);
  });

  it('sums entries inside one window', () => {
    const cls = harness.sessionWindowCls([mk(0.1, 0), mk(0.05, 300), mk(0.02, 900)]);
    assert.equal(Math.round(cls * 1000) / 1000, 0.17);
  });

  it('opens a new window on a gap larger than 1s', () => {
    const cls = harness.sessionWindowCls([mk(0.1, 0), mk(0.2, 1500)]);
    assert.equal(cls, 0.2);
  });

  it('caps a window at 5s', () => {
    const cls = harness.sessionWindowCls([mk(0.1, 0), mk(0.2, 4000)]);
    assert.equal(Math.round(cls * 1000) / 1000, 0.2);
  });

  it('is zero for no shifts and never negative', () => {
    assert.equal(harness.sessionWindowCls([]), 0);
    assert.ok(harness.sessionWindowCls([mk(0.0, 10)]) >= 0);
  });
});