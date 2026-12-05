'use strict';

/**
 * Layout shift harness — The Unplugged Wear admin (tuw-admin).
 *
 * Start the app first:  pnpm dev:admin   →  http://localhost:3024
 * (or `pnpm start:admin` after `pnpm build:admin` to test the built app).
 *
 * Admin is behind staff auth, so record with a session:
 *   node .opencode/skills/fix-layout-shift/scripts/shifts.cjs login .opencode/skills/fix-layout-shift/shifts-admin.config.cjs
 *   node .opencode/skills/fix-layout-shift/scripts/shifts.cjs run .opencode/skills/fix-layout-shift/shifts-admin.config.cjs before
 *
 * The saved session lands in storageState below (already gitignored via out/).
 */

module.exports = {
  name: 'admin',
  baseURL: 'http://localhost:3024',

  storageState: 'out/layout-shift/storage-admin.json',
  loginPath: '/login',

  widths: [390, 1440],
  quietMs: 1200,
  settleMs: 8000,
  scrollPass: true,

  network: { latencyMs: 150, downMbps: 1.6, upMbps: 0.75 }, // DevTools "Slow 4G"

  routes: [
    { path: '/login' }, // two-panel auth shell, Suspense fallback with minHeight 100vh
    { path: '/signup' },
    { path: '/forgot-password' },
    { path: '/dashboard' }, // KPI cards, charts, tables
    { path: '/orders' },
    { path: '/shipments' },
    { path: '/fulfillment' },
    { path: '/abandoned' },
    { path: '/returns' },
    { path: '/refunds' },
    { path: '/products' }, // table + selection banner + save buttons
    { path: '/products/categories' },
    { path: '/products/reviews' },
    { path: '/collections' },
    { path: '/customers' },
    { path: '/discounts' },
    { path: '/gift-cards' },
    { path: '/designs' },
    { path: '/payments' },
    { path: '/support' },
    { path: '/notifications' },
    { path: '/team' },
    { path: '/reports' },
    { path: '/content' },
    { path: '/content/home' },
    { path: '/content/pages' },
    { path: '/content/journal' },
    { path: '/content/journal/new' },
    { path: '/content/faqs' },
    { path: '/content/media' },
    { path: '/content/navigation' },
    { path: '/settings' },
    { path: '/settings/general' },
    { path: '/settings/payments' },
    { path: '/settings/shipping' },
    { path: '/settings/taxes' },
    { path: '/settings/policies' },
    { path: '/settings/brand' },
    { path: '/settings/notifications' },
    { path: '/settings/fulfillment' },
    { path: '/settings/attributes' },
    { path: '/design-system' }, // primitive inventory: buttons, inputs, cards
    { path: '/access-denied' },
  ],

  flows: [
    {
      name: 'orders-filter-paginate',
      route: '/orders',
      steps: [
        { click: 'Filter' },
        { wait: 600 },
        { click: 'Pending' },
        { wait: 1500 }, // filtered rows replace the table
        { click: 'Next' }, // pagination banner + new rows
        { wait: 1500 },
      ],
    },
    {
      name: 'product-save',
      route: '/products',
      steps: [
        { click: 'Edit' }, // first row action — drawer/modal over the table
        { wait: 600 },
        { fill: ['input', ' The Unplugged Wear'] },
        { click: 'Save' }, // Save → Saving… — does the button resize?
        { wait: 2000 },
      ],
    },
    {
      name: 'notifications-open',
      route: '/notifications',
      steps: [
        { click: 'Notifications' }, // header bell → popover over the page
        { wait: 1200 }, // does the page behind jump when the scrollbar goes?
        { click: 'Profile' }, // dropdown menu
        { wait: 1200 },
      ],
    },
  ],
};