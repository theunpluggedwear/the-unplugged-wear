'use strict';

/**
 * Layout shift harness — The Unplugged Wear storefront (tuw-website).
 *
 * Start the app first:  pnpm dev:website   →  http://localhost:3007
 * (or `pnpm start:website` after `pnpm build:website` to test the built app).
 *
 * Record:  node .opencode/skills/fix-layout-shift/scripts/shifts.cjs run .opencode/skills/fix-layout-shift/shifts-storefront.config.cjs before
 * Sign in: node .opencode/skills/fix-layout-shift/scripts/shifts.cjs login .opencode/skills/fix-layout-shift/shifts-storefront.config.cjs
 *
 * `login` saves a session to storageState below (already gitignored via out/),
 * so /account and /checkout pages can be recorded as a real customer sees them.
 */

module.exports = {
  name: 'storefront',
  baseURL: 'http://localhost:3007',

  // Set by `shifts.cjs login <this file>`. Customer account pages need it.
  storageState: 'out/layout-shift/storage-storefront.json',
  loginPath: '/login',

  // Hard Rule 1: phone + desktop, always. No third width; the shift that
  // matters happens at 390 (mobile chrome) or 1440 (data-dense pages).
  widths: [390, 1440],

  // Watch window per page: stop when no new shift for `quietMs`, never past
  // `settleMs`. Slow 4G + cold cache means pages need the full window.
  quietMs: 1200,
  settleMs: 8000,
  scrollPass: true, // scroll once per page so lazy sections/infinite lists shift into view

  network: { latencyMs: 150, downMbps: 1.6, upMbps: 0.75 }, // DevTools "Slow 4G"

  routes: [
    { path: '/' }, // hero, editorial sections, bag/wishlist summaries
    { path: '/shop' }, // product grid, filters, image loading
    { path: '/collections' },
    { path: '/collections/everyday-tees' },
    { path: '/products/everyday-pullover-hoodie' }, // PDP: gallery, variants, price
    { path: '/search' }, // search suggestions and result grid
    { path: '/cart' }, // quantity steppers and totals as numbers change
    { path: '/about' },
    { path: '/about/sustainability' },
    { path: '/journal' },
    { path: '/journal/choosing-our-blanks' },
    { path: '/contact' },
    { path: '/faq' },
    { path: '/policies' },
    { path: '/policies/shipping' },
    { path: '/policies/returns' },
    { path: '/policies/privacy' },
    { path: '/policies/terms' },
    { path: '/size-guide' },
    { path: '/gift-cards/balance' },
    { path: '/track-order' },
    { path: '/checklist' },
    { path: '/design-system' }, // primitive inventory: buttons, inputs, cards
    { path: '/login' },
    { path: '/register' },
    { path: '/forgot-password' },
    { path: '/account', note: 'auth' }, // run `login` first
    { path: '/account/orders', note: 'auth' },
    { path: '/account/profile', note: 'auth' },
    { path: '/account/addresses', note: 'auth' },
    { path: '/account/wishlist', note: 'auth' },
    { path: '/account/returns', note: 'auth' },
    { path: '/account/orders/ORDER_ID', note: 'auth; replace ORDER_ID with a real order from seed data' },
    { path: '/checkout', note: 'auth + a non-empty bag' },
  ],

  // Phase 3 flows. Strings are matched by role then text, loosely; a missed
  // step is logged (not fatal) — retune the copy to the app as it changes.
  flows: [
    {
      name: 'pdp-add-to-bag',
      route: '/products/everyday-pullover-hoodie',
      steps: [
        { click: 'M', note: 'size/variant selection — watch the Add to bag button move' },
        { click: 'Add to bag' },
        { wait: 1500 }, // label change, bag summary, toast
        { scroll: 1200 },
        { click: 'Bag' }, // then the cart totals
        { wait: 1500 },
      ],
    },
    {
      name: 'search-filter',
      route: '/shop',
      steps: [
        { click: 'Filter' },
        { wait: 600 },
        { click: 'T-shirts' },
        { wait: 1200 }, // filtered grid replaces the old one
      ],
    },
    {
      name: 'newsletter-error',
      route: '/',
      steps: [
        { fill: ['footer input[type="email"], input[type="email"]', 'not-an-email'] },
        { click: 'Subscribe' }, // validation text appears — does it push anything?
        { wait: 1200 },
      ],
    },
  ],
};