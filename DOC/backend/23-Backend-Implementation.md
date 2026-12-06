# Backend Implementation Plan — How the Code Is Built

> Status: Active | Last Updated: 2026-11-10
> Decisions agreed with the owner on 2026-11-10. Topology: file 12.
> Module rules: `4.API-Design.md`. Rendering rules: the
> `nextjs-rendering` skill in `state-for-agents/{admin,storefront}/skills/`.

## 1. No extra deployments

The backend runs **inside the two apps that are already deployed**:

- `tuw-website` serves the storefront API from its own route handlers and
  server actions.
- `tuw-admin` serves the admin API the same way.
- Shared backend code lives in a **workspace package** (`packages/heart`,
  added to `pnpm-workspace.yaml`). Each app imports it and Next.js bundles
  it into that app's own build (`transpilePackages: ['@tuw/heart']`), so the
  package is **never deployed on its own**. The "apps never import each
  other" rule still holds: the package belongs to neither app.

```
packages/heart/src/
  platform/      db client, errors, auth/session, guards, idempotency, jobs, events
  modules/       cart, catalog, orders, returns, … (index.ts = public API)
  integrations/  payments/, fulfillment/, email/, storage/ (registry + adapters)
tuw-website/src/app/…   pages, server actions, route handlers (thin)
tuw-admin/src/app/…     pages, server actions, route handlers (thin)
```

A change to cart rules is made once in `modules/cart` and applies to both
apps on their next deploy.

## 2. Database access: Drizzle, portable to any Postgres

- **Drizzle ORM** for type-safe queries; `sql\`…\`` templates for the few
  queries an ORM writes badly (reports, ranked search, atomic stock
  decrement). Both are parameterised — no string-built SQL.
- **Driver: `pg` (node-postgres)** — speaks the standard Postgres
  protocol, so the same code runs on Neon, a local Postgres, RDS, Supabase
  or a self-hosted server. Switching host = changing `DATABASE_URL`. The
  Neon-only HTTP driver is not used, so nothing ties us to Neon.
- **Schema source of truth stays `db/migrate/*.sql`.** Drizzle table
  definitions are generated from the live database (`drizzle-kit pull`)
  after migrations run, and a test fails if they drift from the SQL.
- Pooling: serverless functions use Neon's pooled URL (`DATABASE_URL`);
  migrations and tests use the direct URL (`DATABASE_URL_UNPOOLED`).

**Why not raw SQL everywhere?** It is just as portable but gives no
compile-time checks — a renamed column breaks at runtime in production.
**Why not a heavy ORM (Prisma)?** It owns the schema and its own migration
format, which fights our hand-written SQL files. Drizzle sits in between:
types from our schema, SQL-shaped queries, no lock-in.

## 3. Role-based access, declared once

Next.js has no class decorators for route handlers or server actions, so
guards are **higher-order functions** — the same idea as a NestJS
`@Roles()` decorator, declared at the top of each entry point:

```ts
// server action (storefront or admin)
export const refundOrder = action({ permission: 'order.refund', input: RefundInput },
  async ({ input, ctx }) => payments.refund(ctx, input));

// route handler
export const POST = route({ role: 'admin', input: ImportInput }, handler);
```

`action()` / `route()` (in `platform/guards`) verify the session, check
the role or permission, validate input with zod, apply the idempotency key
and map errors to the API envelope. Server Components call the Data Access
Layer (`requireUser()`, `requireRole('admin')`) before reading data.
`proxy.ts` only does fast redirects for signed-out users — it is never the
security check (Next.js 16 guidance). Each check lives in one place.

## 4. Background jobs: Vercel Cron now, portable later

- Every job is a plain function in its module (`fulfillment.submitDue`,
  `fulfillment.syncOpen`, `notifications.sendQueued`,
  `inventory.notifyRestocked`, `giftCards.expireDue`) registered in
  `platform/jobs`.
- **Now:** Vercel Cron calls `/api/cron/[job]` in the admin app, protected
  by `CRON_SECRET`; the route just calls `runJob(name)`.
- **Later:** a Node worker on our own server calls the same `runJob(name)`
  on a timer — no job code changes.
- Jobs read their work from rows (`orders.cancellable_until`,
  `fulfillment_orders.status`, `email_logs.status`) and claim them with
  `SELECT … FOR UPDATE SKIP LOCKED`, so two runners never take the same
  row, and every job is safe to retry.

## 5. Next.js features (both apps)

Cache Components with Partial Prerendering, Server Components by default,
small Client Components only where interaction needs them, Server Actions
for mutations, tag-based cache invalidation after writes. The rules for
when to use each are in the `nextjs-rendering` skill.

## 6. Environments and testing

| Where | Database |
|---|---|
| Owner's machine | Neon **development** branch (`.env.local`, gitignored) |
| Teammates | Their own local Postgres or their own Neon branch — same code, different `DATABASE_URL` |
| Vercel preview | Neon preview branch |
| Production | Neon main branch |

- `pnpm db:migrate` applies `db/migrate/*.sql` in order and records them in
  `schema_migrations` (with a checksum; a changed applied file is
  refused); `pnpm db:seed` runs the seed; `pnpm db:status` shows what is
  applied; `pnpm db:reset` rebuilds a dev database. All work on any
  Postgres (`db/scripts/db.mjs`, driver `pg`). Applied to the Neon dev
  branch on 2026-11-10: 99 tables + `schema_migrations`.
- Integration tests create a throwaway schema per run on whatever database
  `DATABASE_URL` points to, apply the migrations there, and drop it
  afterwards. They never touch production.
- Unit tests (`node --test`) need no database.

## 7. Settings that change without a deploy

Shipping fees are not final. They are already rows in `store_settings`
(`shipping.standard_fee`, `shipping.free_threshold`, `shipping.cod_fee`),
read by the checkout module through one function, and edited in admin
Settings. Changing a fee is one edit in the admin — no code change, no
migration. The same applies to the cancel window, exchange window, gift
card validity and low-stock threshold.

**As built (TL-BE-04, 2026-11-11).** `modules/settings` keeps one registry
entry per key (`keys.ts`: zod rule, fallback, admin tab, public or staff).
The seed has exactly the registry's keys (21 since `shipping.express_fee`, migration 022; a test checks both ways).

- Money keys are rupee strings (`"150.00"`) in jsonb and paise in code;
  `017-settings-registry.sql` rewrote the old numeric rows.
- Provider state is only in `integration_providers`; the duplicate keys
  `fulfillment.partner`, `fulfillment.environment` and
  `payments.stripe_live_mode` were removed (017).
- Saves refuse unknown, other-tab and read-only keys, report every bad
  field, write only changed keys, and audit the diff (`audit_logs`,
  `settings.update`) in the same transaction.
- Reads never throw on a corrupt or missing row: fallback + warning.
- Storefront: `getStorefrontSettings()` (`'use cache'`, tag `settings`,
  `cacheLife('hours')`; `'minutes'` with seed defaults if the database is
  down) is read once in the root layout and handed to Client Components via
  `useSiteSettings()`. Fees in the demo cart, the shipping policy copy, the
  product page delivery line, the contact page and the demo invoice read it.
- Admin save → `POST <STOREFRONT_URL>/api/revalidate` (header
  `x-revalidate-secret`, tags allow-list). `settings` expires immediately
  (`{ expire: 0 }`) because it changes prices shown; other tags use `'max'`.
  If the call fails the save still succeeds and the admin says the
  storefront will catch up within the hour.
- Admin `/settings/<tab>` routes (general, brand, shipping, taxes &
  invoices, orders & policies, payments, fulfillment, notifications), each
  `requireStaff('settings.manage')` with its own Suspense boundary.

## 8. Phases

1. **Core modules (now):** platform, auth, catalog, cart, checkout and
   orders (with mock payments), returns and exchanges, gift cards,
   newsletter, FAQs, support, settings, notifications (in-app), analytics.
   Each one replaces the demo data on its screens as it goes live.
2. **Integrations (last):** Razorpay, email provider, R2 uploads, Qikink
   live API, GST invoice PDFs/emails — see the `TL-INT-*` backlog in
   `state-for-agents/admin/tasks.json`.
3. Styling (Complete the Look) ships after the core store (file 19).

## 9. Environment matrix (TL-BE-17.01)

Two apps deploy separately but share one database and one backend package.
A variable set in only one app is invisible to the other — for example
`RESEND_API_KEY` in `tuw-website` does not configure the admin's email
transport. Use this table when setting up a machine or a Vercel project.

`Admin` and `Website` mean the variable is read by that app's process
(including code it bundles from `packages/heart`). "Required" means the app
cannot work correctly without it; integration keys are optional and leave the
built-in sandbox/simulator active when blank.

| Variable | Admin | Website | Required | Purpose | Where to set |
|---|---|---|---|---|---|
| `DATABASE_URL` | yes | yes | yes | pooled Postgres connection for app reads/writes | `.env.local` in each app; Vercel env for both (same value) |
| `DATABASE_URL_UNPOOLED` | yes | yes | yes | migrations, integration tests, DDL | same — direct connection, not the pooler |
| `DATABASE_POOL_MAX` | yes | yes | no | connection pool size (default 5) | same |
| `DATABASE_POOL_IDLE_MS` | yes | yes | no | idle connection timeout (default 300000) | same |
| `AUTH_SECRET` | yes | yes | yes | token signing and rate-limit key hashing | same value in both apps; never shared with the browser |
| `AUTH_SHOW_DEV_LINKS` | yes | yes | no | dev-only: show verification/reset links on screen | local dev only; ignored in production |
| `CRON_SECRET` | yes | — | yes | `Authorization: Bearer` for `/api/cron/<job>` | admin only |
| `REVALIDATE_SECRET` | yes | yes | yes | admin → storefront `x-revalidate-secret` | same value in both apps |
| `TUW_DISABLED_PLUGINS` | no | no | no | comma-separated plugin ids to unregister at boot (e.g. `personalization`) | hard kill switch; blank enables all registered plugins |
| `STOREFRONT_URL` | yes | — | yes | origin admin calls for cache revalidation and links | admin only; no trailing slash |
| `APP_URL` | — | yes | yes | public origin used in emails and link builders | website only |
| `RESEND_API_KEY` | yes | yes | no | real email transport via the adapter in `integrations/email` | both apps; blank uses the local outbox |
| `EMAIL_FROM` | yes | yes | no | verified-domain sender for real email | both apps; gmail.com is not a verified Resend domain |
| `EMAIL_PROVIDER` | yes | yes | no | explicit adapter override; blank auto-selects a live adapter | both apps; `resend` or `outbox` |
| `QIKINK_CLIENT_ID` | yes | — | no | live Qikink API credentials | admin only; blank both keys keeps the simulator |
| `QIKINK_CLIENT_SECRET` | yes | — | no | live Qikink API credentials | admin only |
| `QIKINK_BASE_URL` | yes | — | no | canonical Qikink endpoint override | admin only; defaults to `https://api.qikink.com` |
| `QIKINK_ENDPOINT` | yes | — | no | legacy endpoint override, still honoured as fallback | admin only; prefer `QIKINK_BASE_URL` |
| `RAZORPAY_KEY_ID` | yes | yes | no | payments + invoice provider key | both apps |
| `RAZORPAY_KEY_SECRET` | yes | yes | no | Razorpay server-side secret | both apps |
| `RAZORPAY_WEBHOOK_SECRET` | yes | yes | no | webhook signature verification | both apps |
| `RAZORPAY_WEBHOOK_SECRET_PREVIOUS` | yes | yes | no | old secret during rotation | both apps; remove after rotation |
| `PAYMENT_PROVIDER` | yes | yes | no | explicit gateway override; blank uses admin registry | both apps; setting it disables staff switching |
| `INVOICE_PROVIDER` | yes | yes | no | explicit invoice adapter override | both apps; blank uses admin registry |
| `FULFILLMENT_SUBMIT_ENABLED` | yes | — | no | kill switch; `false` blocks partner submission | admin only |
| `TUW_INTERNAL_PAGES` | - | yes | no | build-time flag: `1` exposes `/checklist` and `/design-system` in production | website only; leave unset in deployed builds |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | - | yes | no | optional media origin prefix for storefront videos/posters; blank serves same-origin `/videos` | website only; public env, set at build time |
| `VERCEL_ENV` | - | yes | no | platform deployment environment (`production` / `preview` / `development`); preview deployments emit robots disallow-all | set by Vercel, never by hand |
| `NODE_ENV` | managed | managed | yes | set by Next.js / Vercel, never by hand | - |

Non-obvious rules:

- An explicit `*_PROVIDER` variable wins over the admin registry row. Leave it
  blank if staff should choose the provider in admin.
- `EMAIL_FROM` must be on a domain verified in Resend. A send-only API key
  cannot list domains (`GET /api/domains` returns 401 by design).
- `REVALIDATE_SECRET` and `AUTH_SECRET` must match across the two apps where
  used; mismatches show up as failed revalidation or invalid tokens.
- Secrets are never committed. `.env*.local` files are gitignored; use the
  Vercel dashboard for deployed environments and rotate any key that was
  pasted into chat or a ticket.

