export const instant = false;
import { Suspense } from 'react';
import DashboardShell from '@/components/layout/DashboardShell';
import { AppFallbackSkeleton } from '@/components/layout/page-skeletons';
import { adminNavCounts } from '@tuw/heart/modules/orders';
import { getPaymentGateway } from '@tuw/heart/integrations/payments';
import { session } from '@/server/session';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const claims = await session.requireStaff(undefined, '/dashboard');
  const counts = claims.perms.includes('order.view') || claims.perms.includes('shipment.manage')
    ? await adminNavCounts().catch(() => ({ ordersToConfirm: 0, fulfilmentIssues: 0 }))
    : { ordersToConfirm: 0, fulfilmentIssues: 0 };
  const sandbox = !(await getPaymentGateway().then((g) => g.liveReady()).catch(() => false));
  return (
    <DashboardShell
      sandbox={sandbox}
      permissions={claims.perms}
      counts={{
        ordersToConfirm: claims.perms.includes('order.view') ? counts.ordersToConfirm : 0,
        fulfilmentIssues: claims.perms.includes('shipment.manage') ? counts.fulfilmentIssues : 0,
      }}
    >
      <Suspense fallback={<AppFallbackSkeleton />}>
        {children}
      </Suspense>
    </DashboardShell>
  );
}
