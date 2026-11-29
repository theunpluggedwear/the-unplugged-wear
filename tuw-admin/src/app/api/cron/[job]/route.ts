import { revalidateTag } from 'next/cache';
import { loadJobs, runJob } from '@tuw/heart/platform/jobs/catalog';
import { REPORT_TAGS } from '@tuw/heart/modules/analytics';
import { secretMatches } from '@tuw/heart/platform/guards';

const JOB_TAGS: Record<string, readonly string[]> = {
  'analytics.detectAbandoned': [REPORT_TAGS.abandonedStats, REPORT_TAGS.abandonedList],
  'analytics.rollupDaily': [REPORT_TAGS.dashboardKpis, REPORT_TAGS.dashboardSales, REPORT_TAGS.reportTraffic],
  'analytics.maintainPartitions': Object.values(REPORT_TAGS),
  'payments.reconcileRazorpay': [
    REPORT_TAGS.dashboardKpis, REPORT_TAGS.dashboardProducts,
    REPORT_TAGS.dashboardRecent, REPORT_TAGS.reportKpis,
  ],
  'invoices.reconcileDocuments': [REPORT_TAGS.dashboardKpis, REPORT_TAGS.reportKpis],
  'webhooks.retryFailed': [REPORT_TAGS.dashboardKpis, REPORT_TAGS.reportKpis],
  'fulfillment.submitDue': [REPORT_TAGS.dashboardRecent],
  'fulfillment.syncOpen': [REPORT_TAGS.dashboardRecent],
};

export async function GET(request: Request, { params }: { params: Promise<{ job: string }> }) {
  const secret = process.env.CRON_SECRET;
  if (!secretMatches(request.headers.get('authorization'), secret ? `Bearer ${secret}` : undefined)) {
    return Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Invalid cron secret.', details: [] } }, { status: 401 });
  }
  const { job } = await params;
  loadJobs();
  const run = await runJob(job);
  if (run.ok) {
    const tags = job === 'platform.runDaily' ? Object.values(REPORT_TAGS) : JOB_TAGS[job] ?? [];
    for (const tag of tags) revalidateTag(tag, 'max');
  }
  return Response.json(run, { status: run.ok ? 200 : run.error === 'Unknown job' ? 404 : 500 });
}
