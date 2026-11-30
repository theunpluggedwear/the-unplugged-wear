export const instant = false;
import Link from 'next/link';



const LABELS: Record<string, string> = {
  'user.manage': 'manage the team',
  'role.manage': 'manage roles',
  'settings.manage': 'change store settings',
  'order.refund': 'issue refunds',
  'report.view': 'view reports',
};

export default async function AccessDeniedPage({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need = '' } = await searchParams;
  const what = LABELS[need] ?? 'open this page';
  return (
    <>
      <div className="max-w-[520px] my-[48px] mx-auto text-center flex flex-col gap-[12px]">
        <h2 className="text-[20px] font-semibold m-0">You don&apos;t have access to this page</h2>
        <p className="text-[14px] text-secondary m-0">
          Your role can&apos;t {what}. Ask an admin to change your role on the Team page if you need it.
        </p>
        <p className="m-0">
          <Link href="/dashboard" style={{ fontWeight: 600, textDecoration: 'underline' }}>Back to the dashboard</Link>
        </p>
      </div>
    </>
  );
}
