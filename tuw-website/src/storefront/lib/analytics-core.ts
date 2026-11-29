import { getClientId, isUuid, uuidv7 } from './analytics-id.ts';

export const EVENTS_ENDPOINT = '/api/events';
export const MAX_BATCH_SIZE = 50;
export const FLUSH_INTERVAL_MS = 5000;
const MAX_REMEMBERED_IDS = 2000;

export type PageViewEvent = {
  id: string;
  page: string;
  referrer?: string;
  eventKind?: 'pageview' | 'heartbeat';
  device?: Record<string, unknown> | null;
  durationMs?: number;
  exited?: boolean;
};

export type ProductViewEvent = { id: string; productId: string };

export type CartEvent = {
  id: string;
  cartId: string;
  eventType: 'item_added' | 'item_removed' | 'qty_changed' | 'cart_viewed';
  payload?: Record<string, unknown>;
};

export type SearchEvent = {
  id: string;
  term: string;
  hits: number;
  resultsClicked?: number;
};

export type AnalyticsBatch = {
  pageViews?: PageViewEvent[];
  productViews?: ProductViewEvent[];
  cartEvents?: CartEvent[];
  searches?: SearchEvent[];
};

type Queued =
  | { kind: 'pageViews'; event: PageViewEvent }
  | { kind: 'productViews'; event: ProductViewEvent }
  | { kind: 'cartEvents'; event: CartEvent }
  | { kind: 'searches'; event: SearchEvent };

type Transport = (batch: AnalyticsBatch) => boolean;

export interface BeaconOptions {
  endpoint?: string;
  batchSize?: number;
  flushIntervalMs?: number;
  transport?: Transport;
  now?: () => number;
}

function defaultTransport(endpoint: string): Transport {
  return (batch) => {
    const body = JSON.stringify(batch);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        if (navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }))) return true;
      } catch {
        return false;
      }
    }
    if (typeof fetch === 'function') {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => undefined);
      return true;
    }
    return false;
  };
}

export function createAnalyticsBeacon(options: BeaconOptions = {}) {
  const endpoint = options.endpoint ?? EVENTS_ENDPOINT;
  const batchSize = Math.max(1, options.batchSize ?? MAX_BATCH_SIZE);
  const intervalMs = Math.max(1, options.flushIntervalMs ?? FLUSH_INTERVAL_MS);
  const send = options.transport ?? defaultTransport(endpoint);
  let resolvedClientId: string | null | undefined;
  const pending: Queued[] = [];
  const heldCart: Omit<CartEvent, 'cartId'>[] = [];
  const seen = new Set<string>();
  const seenOrder: string[] = [];
  let cartId: string | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let listening = false;

  function remember(id: string): boolean {
    if (seen.has(id)) return false;
    seen.add(id);
    seenOrder.push(id);
    if (seenOrder.length > MAX_REMEMBERED_IDS) {
      const oldest = seenOrder.shift();
      if (oldest) seen.delete(oldest);
    }
    return true;
  }

  function flush(): void {
    while (pending.length > 0) {
      const taken = pending.splice(0, batchSize);
      const batch: AnalyticsBatch = {};
      for (const item of taken) {
        if (item.kind === 'pageViews') (batch.pageViews ??= []).push(item.event);
        if (item.kind === 'productViews') (batch.productViews ??= []).push(item.event);
        if (item.kind === 'cartEvents') (batch.cartEvents ??= []).push(item.event);
        if (item.kind === 'searches') (batch.searches ??= []).push(item.event);
      }
      try {
        send(batch);
      } catch {
        return;
      }
    }
  }

  function enqueue(item: Queued): void {
    if (!remember(item.event.id)) return;
    pending.push(item);
    if (pending.length >= batchSize) flush();
  }

  function newId(): string {
    return uuidv7(options.now?.());
  }

  function setCartId(id: string | null): void {
    cartId = isUuid(id) ? id : null;
    if (!cartId) {
      heldCart.length = 0;
      return;
    }
    while (heldCart.length > 0) {
      const event = heldCart.shift()!;
      enqueue({ kind: 'cartEvents', event: { ...event, cartId } });
    }
    flush();
  }

  function emitPageView(
    page: string,
    referrer?: string,
    details?: Pick<PageViewEvent, 'eventKind' | 'device' | 'durationMs' | 'exited'>,
  ): void {
    if (!page) return;
    enqueue({
      kind: 'pageViews',
      event: {
        id: newId(),
        page,
        ...(referrer !== undefined ? { referrer } : {}),
        ...(details ?? {}),
      },
    });
  }

  function emitProductView(productId: string): void {
    if (!isUuid(productId)) return;
    enqueue({ kind: 'productViews', event: { id: newId(), productId } });
  }

  function emitCartEvent(
    eventType: CartEvent['eventType'],
    payload?: Record<string, unknown>,
  ): void {
    const event = { id: newId(), eventType, ...(payload ? { payload } : {}) };
    if (!cartId) {
      if (heldCart.length < batchSize) heldCart.push(event);
      else console.warn(`[analytics] Dropped cart event '${event.eventType}': no cart id and ${batchSize} events already held.`);
      return;
    }
    enqueue({ kind: 'cartEvents', event: { ...event, cartId } });
  }

  function emitSearch(term: string, hits: number, resultsClicked?: number): void {
    if (!term || !Number.isFinite(hits) || hits < 0) return;
    enqueue({
      kind: 'searches',
      event: {
        id: newId(),
        term,
        hits,
        ...(resultsClicked !== undefined ? { resultsClicked } : {}),
      },
    });
  }

  function start(): void {
    if (typeof window === 'undefined') return;
    if (timer === null) timer = setInterval(() => flush(), intervalMs);
    if (!listening) {
      window.addEventListener('pagehide', flush);
      listening = true;
    }
  }

  function stop(): void {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    if (listening && typeof window !== 'undefined') {
      window.removeEventListener('pagehide', flush);
      listening = false;
    }
  }

  function reset(): void {
    pending.length = 0;
    heldCart.length = 0;
    seen.clear();
    seenOrder.length = 0;
    cartId = null;
  }

  return {
    get clientId() {
      if (resolvedClientId === undefined) resolvedClientId = getClientId();
      return resolvedClientId;
    },
    enqueue,
    flush,
    start,
    stop,
    reset,
    setCartId,
    emitPageView,
    emitProductView,
    emitCartEvent,
    emitSearch,
    get pendingCount() {
      return pending.length + heldCart.length;
    },
  };
}

export const beacon = createAnalyticsBeacon();

export type AnalyticsApi = ReturnType<typeof createAnalyticsBeacon>;
