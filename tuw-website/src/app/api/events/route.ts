import { NextRequest, NextResponse } from 'next/server';
import { recordAnalyticsEvents } from '@tuw/heart/modules/analytics';
import { hitRateLimit } from '@tuw/heart/platform/ratelimit';
import { AppError } from '@tuw/heart/platform/errors';
import { session } from '@/server/session';
import { getStorefrontSettings } from '@/server/settings';
import { eventSchema } from './schema';

export async function POST(req: NextRequest) {
  try {
    const parsed = eventSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid event payload.', details: parsed.error.issues.slice(0, 5) }, { status: 400 });
    }

    const settings = await getStorefrontSettings();
    if (!settings.analyticsEnabled) {
      return NextResponse.json({ ok: true, recorded: { pageViews: 0, productViews: 0, cartEvents: 0, searches: 0 } });
    }

    const context = await session.resolveContext();
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim()
      || req.headers.get('x-real-ip') || 'unknown';
    await hitRateLimit('analytics.ingest', [
      { key: ip, max: 300, windowSeconds: 600 },
      { key: context.guestSessionId ?? context.user?.id ?? ip, max: 100, windowSeconds: 600 },
    ]);

    const sessionId = context.guestSessionId ?? await session.ensureGuestId();
    const result = await recordAnalyticsEvents(
      { sessionId, userId: context.user?.id ?? null },
      {
        ...(parsed.data.pageViews !== undefined ? {
          pageViews: parsed.data.pageViews.map((view) => ({
            id: view.id,
            page: view.page,
            ...(view.referrer !== undefined ? { referrer: view.referrer } : {}),
            ...(view.eventKind !== undefined ? { eventKind: view.eventKind } : {}),
            ...(view.device !== undefined ? { device: view.device } : {}),
            ...(view.durationMs !== undefined ? { durationMs: view.durationMs } : {}),
            ...(view.exited !== undefined ? { exited: view.exited } : {}),
          })),
        } : {}),
        ...(parsed.data.productViews !== undefined ? { productViews: parsed.data.productViews } : {}),
        ...(parsed.data.cartEvents !== undefined ? {
          cartEvents: parsed.data.cartEvents.map((event) => ({
            id: event.id,
            cartId: event.cartId,
            eventType: event.eventType,
            ...(event.payload !== undefined ? { payload: event.payload } : {}),
          })),
        } : {}),
        ...(parsed.data.searches !== undefined ? {
          searches: parsed.data.searches.map((search) => ({
            id: search.id,
            term: search.term,
            hits: search.hits,
            ...(search.resultsClicked !== undefined ? { resultsClicked: search.resultsClicked } : {}),
          })),
        } : {}),
      },
    );
    return NextResponse.json({ ok: true, recorded: result });
  } catch (error) {
    if (error instanceof AppError && error.code === 'RATE_LIMITED') {
      return NextResponse.json({ error: error.message }, { status: 429 });
    }
    const message = error instanceof Error ? error.message : '';
    if (/foreign key|violates/.test(message)) {
      return NextResponse.json({ error: 'An event referenced an unknown product or cart.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Could not record analytics events.' }, { status: 500 });
  }
}
