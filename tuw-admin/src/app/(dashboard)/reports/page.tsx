export const instant = false;
import { Suspense } from 'react';
import {
  adminGetReportCustomers,
  adminGetReportOperations,
  adminGetReportOverview,
  adminGetReportSales,
  adminGetReportSearch,
  adminGetReportTrafficForPeriod,
} from '@tuw/heart/modules/analytics';
import ReportControls from './_components/ReportControls';
import OverviewView from './_components/OverviewView';
import SalesView from './_components/SalesView';
import CustomersReportView from './_components/CustomersReportView';
import OperationsView from './_components/OperationsView';
import TrafficView from './_components/TrafficView';
import SearchView from './_components/SearchView';
import { resolveRange, todayIst } from './_lib/period';
import { ContentCard, PageHeader, Skeleton } from '@/components/ui';
import { session } from '@/server/session';

function OverviewFallback() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => <ContentCard key={i}><Skeleton height="64px" /></ContentCard>)}
      </div>
      <ContentCard><Skeleton height="240px" /></ContentCard>
    </div>
  );
}

async function Sales({ actorId, from, to }: { actorId: string; from: string; to: string }) {
  const data = await adminGetReportSales(actorId, { from, to });
  return <SalesView period={{ from, to }} data={data} storefrontOrigin={process.env.STOREFRONT_URL ?? ''} />;
}

async function Customers({ actorId, from, to }: { actorId: string; from: string; to: string }) {
  const data = await adminGetReportCustomers(actorId, { from, to });
  return <CustomersReportView period={{ from, to }} data={data} />;
}

async function Operations({ actorId, from, to }: { actorId: string; from: string; to: string }) {
  const data = await adminGetReportOperations(actorId, { from, to });
  return <OperationsView period={{ from, to }} data={data} />;
}

async function TrafficTab({ actorId, from, to }: { actorId: string; from: string; to: string }) {
  const data = await adminGetReportTrafficForPeriod(actorId, { from, to });
  return <TrafficView period={{ from, to }} data={data} />;
}

async function SearchTab({ actorId, from, to }: { actorId: string; from: string; to: string }) {
  const data = await adminGetReportSearch(actorId, { from, to });
  return <SearchView period={{ from, to }} data={data} />;
}

async function Overview({ actorId, from, to, compare }: { actorId: string; from: string; to: string; compare: boolean }) {
  const data = await adminGetReportOverview(actorId, { from, to });
  return <OverviewView data={data} compare={compare} />;
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const claims = await session.requireStaff('report.view', '/reports');
  const r = resolveRange(await searchParams);
  return (
    <>
      <PageHeader title="Analytics & reports" subtitle="Sales, orders and customers from recorded store activity." />
      <ReportControls range={r.key} from={r.from} to={r.to} compare={r.compare} tab={r.tab} today={todayIst()} />

      {r.tab === 'overview' ? (
        <Suspense key={`${r.from}:${r.to}`} fallback={<OverviewFallback />}>
          <Overview actorId={claims.sub} from={r.from} to={r.to} compare={r.compare} />
        </Suspense>
      ) : r.tab === 'sales' ? (
        <Suspense key={`s:${r.from}:${r.to}`} fallback={<OverviewFallback />}>
          <Sales actorId={claims.sub} from={r.from} to={r.to} />
        </Suspense>
      ) : r.tab === 'customers' ? (
        <Suspense key={`c:${r.from}:${r.to}`} fallback={<OverviewFallback />}>
          <Customers actorId={claims.sub} from={r.from} to={r.to} />
        </Suspense>
      ) : r.tab === 'operations' ? (
        <Suspense key={`o:${r.from}:${r.to}`} fallback={<OverviewFallback />}>
          <Operations actorId={claims.sub} from={r.from} to={r.to} />
        </Suspense>
      ) : r.tab === 'traffic' ? (
        <Suspense key={`t:${r.from}:${r.to}`} fallback={<OverviewFallback />}>
          <TrafficTab actorId={claims.sub} from={r.from} to={r.to} />
        </Suspense>
      ) : (
        <Suspense key={`q:${r.from}:${r.to}`} fallback={<OverviewFallback />}>
          <SearchTab actorId={claims.sub} from={r.from} to={r.to} />
        </Suspense>
      )}
    </>
  );
}
