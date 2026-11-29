import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';

export interface EventActor {
  sessionId: string;
  userId: string | null;
}

export interface PageViewEvent {
  id: string;
  page: string;
  referrer?: string | null;
  eventKind?: 'pageview' | 'heartbeat';
  durationMs?: number | null;
  exited?: boolean;
  device?: Record<string, unknown> | null;
}

export interface ProductViewEvent {
  id: string;
  productId: string;
}

export interface CartEventInput {
  id: string;
  cartId: string;
  eventType: 'item_added' | 'item_removed' | 'qty_changed' | 'cart_viewed';
  payload?: Record<string, unknown>;
}

export interface SearchEventInput {
  id: string;
  term: string;
  hits: number;
  resultsClicked?: number;
}

export interface AnalyticsEventBatch {
  pageViews?: PageViewEvent[];
  productViews?: ProductViewEvent[];
  cartEvents?: CartEventInput[];
  searches?: SearchEventInput[];
}

export interface EventWriteResult {
  pageViews: number;
  productViews: number;
  cartEvents: number;
  searches: number;
}

function tsFor(id: string): string {
  const hex = id.replace(/-/g, '').slice(0, 12);
  if (/^[0-9a-f]{12}$/i.test(hex)) {
    const ms = Number.parseInt(hex, 16);
    if (Number.isFinite(ms) && ms > 0) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

function stamped<T extends { id: string }>(rows: T[]): Array<T & { ts: string }> {
  return rows.map((row) => ({ ...row, ts: tsFor(row.id) }));
}

export interface DerivedSessionFields {
  pages: string[];
  exitPage: string | null;
  device: Record<string, unknown> | null;
  endedAt: string | null;
  lastSeenAt: string | null;
}

export function deriveSessionFields(events: PageViewEvent[]): DerivedSessionFields {
  const pages: string[] = [];
  const seen = new Set<string>();
  let exitPage: string | null = null;
  let exitTs: string | null = null;
  let device: Record<string, unknown> | null = null;
  let deviceTs: string | null = null;
  let lastSeenAt: string | null = null;

  for (const event of events) {
    if (event.page && !seen.has(event.page)) {
      seen.add(event.page);
      pages.push(event.page);
    }
    const ts = tsFor(event.id);
    if (lastSeenAt === null || ts > lastSeenAt) lastSeenAt = ts;
    if (event.exited && (exitTs === null || ts >= exitTs)) {
      exitPage = event.page;
      exitTs = ts;
    }
    if (event.device && (deviceTs === null || ts >= deviceTs)) {
      device = event.device;
      deviceTs = ts;
    }
  }

  return { pages, exitPage, device, endedAt: exitTs, lastSeenAt };
}

const varchar500Array = (values: string[]) =>
  sql`ARRAY(SELECT value::varchar(500) FROM jsonb_array_elements_text(${JSON.stringify(values)}::jsonb) AS value)`;

export async function recordAnalyticsEvents(actor: EventActor, batch: AnalyticsEventBatch): Promise<EventWriteResult> {
  const db = getDb();
  const pages = batch.pageViews ?? [];
  const products = batch.productViews ?? [];
  const carts = batch.cartEvents ?? [];
  const searches = batch.searches ?? [];

  const derived = deriveSessionFields(pages);
  await db.execute(sql`
    INSERT INTO analytics_sessions
      (id, session_id, user_id, started_at, last_seen_at, pages, exit_page, device, ended_at)
    VALUES (
      gen_random_uuid(), ${actor.sessionId}, ${actor.userId}::uuid, now(),
      COALESCE(${derived.lastSeenAt}::timestamptz, now()),
      ${varchar500Array(derived.pages)},
      ${derived.exitPage},
      ${derived.device ? JSON.stringify(derived.device) : null}::jsonb,
      ${derived.endedAt}::timestamptz)
    ON CONFLICT (session_id) DO UPDATE SET
      last_seen_at = GREATEST(analytics_sessions.last_seen_at, EXCLUDED.last_seen_at),
      user_id = COALESCE(EXCLUDED.user_id, analytics_sessions.user_id),
      pages = COALESCE((
        SELECT ARRAY(
          SELECT DISTINCT value::varchar(500)
          FROM unnest(analytics_sessions.pages || EXCLUDED.pages) AS value
          WHERE value IS NOT NULL AND value <> '')
      ), analytics_sessions.pages),
      exit_page = COALESCE(EXCLUDED.exit_page, analytics_sessions.exit_page),
      device = COALESCE(EXCLUDED.device, analytics_sessions.device),
      ended_at = COALESCE(EXCLUDED.ended_at, analytics_sessions.ended_at)`);

  let recordedPages = 0;
  if (pages.length) {
    const result = await db.execute<{ n: number }>(sql`
      WITH written AS (
        INSERT INTO page_views (id, session_id, user_id, page, referrer, event_kind, duration_ms, exited, device, ts)
        SELECT x.id::uuid, ${actor.sessionId}, ${actor.userId}::uuid, x.page, x.referrer,
          COALESCE(x."eventKind", 'pageview'), x."durationMs", COALESCE(x.exited, false), x.device::jsonb,
          x.ts::timestamptz
        FROM jsonb_to_recordset(${JSON.stringify(stamped(pages))}::jsonb)
          AS x(id text, page text, referrer text, "eventKind" text, "durationMs" int, exited bool, device jsonb, ts text)
        ON CONFLICT (id, ts) DO NOTHING RETURNING id)
      SELECT count(*)::int AS n FROM written`);
    recordedPages = result.rows[0]?.n ?? 0;
  }

  let recordedProducts = 0;
  if (products.length) {
    const result = await db.execute<{ n: number }>(sql`
      WITH written AS (
        INSERT INTO product_views (id, product_id, session_id, user_id, ts)
        SELECT x.id::uuid, x."productId"::uuid, ${actor.sessionId}, ${actor.userId}::uuid, x.ts::timestamptz
        FROM jsonb_to_recordset(${JSON.stringify(stamped(products))}::jsonb) AS x(id text, "productId" text, ts text)
        ON CONFLICT (id, ts) DO NOTHING RETURNING id)
      SELECT count(*)::int AS n FROM written`);
    recordedProducts = result.rows[0]?.n ?? 0;
  }

  let recordedCarts = 0;
  if (carts.length) {
    const result = await db.execute<{ n: number }>(sql`
      WITH written AS (
        INSERT INTO cart_events (id, cart_id, user_id, event_type, payload, ts)
        SELECT x.id::uuid, x."cartId"::uuid, ${actor.userId}::uuid, x."eventType", COALESCE(x.payload::jsonb, '{}'::jsonb), x.ts::timestamptz
        FROM jsonb_to_recordset(${JSON.stringify(stamped(carts))}::jsonb)
          AS x(id text, "cartId" text, "eventType" text, payload jsonb, ts text)
        ON CONFLICT (id, ts) DO NOTHING RETURNING id)
      SELECT count(*)::int AS n FROM written`);
    recordedCarts = result.rows[0]?.n ?? 0;
  }

  let recordedSearches = 0;
  if (searches.length) {
    const result = await db.execute<{ n: number }>(sql`
      WITH written AS (
        INSERT INTO search_terms (id, term, hits, results_clicked, session_id, ts)
        SELECT x.id::uuid, x.term, x.hits, COALESCE(x."resultsClicked", 0), ${actor.sessionId}, x.ts::timestamptz
        FROM jsonb_to_recordset(${JSON.stringify(stamped(searches))}::jsonb)
          AS x(id text, term text, hits int, "resultsClicked" int, ts text)
        ON CONFLICT (id, ts) DO NOTHING RETURNING id)
      SELECT count(*)::int AS n FROM written`);
    recordedSearches = result.rows[0]?.n ?? 0;
  }

  return {
    pageViews: recordedPages,
    productViews: recordedProducts,
    cartEvents: recordedCarts,
    searches: recordedSearches,
  };
}
