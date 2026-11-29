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
      parsed.data,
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
