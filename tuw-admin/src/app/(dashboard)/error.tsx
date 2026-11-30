'use client';

import { useEffect } from 'react';
import { AlertTriangle, LayoutDashboard, RefreshCw } from 'lucide-react';
import { Button, ContentCard, LinkButton } from '@/components/ui';

/**
 * A failed page inside the admin: the sidebar and top bar stay put, only the
 * page area shows this, so staff can retry or move to another section.
 */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Admin page failed:', error);
  }, [error]);

  return (
    <ContentCard>
      <div role="alert" className="flex flex-col items-center text-center gap-[14px] py-[48px] px-[16px]">
        <span className="w-[52px] h-[52px] rounded-[999px] bg-error-bg text-error-text flex items-center justify-center">
          <AlertTriangle size={24} aria-hidden="true" />
        </span>
        <div>
          <h2 className="m-0 text-[18px] font-semibold text-primary">This page didn’t load</h2>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--tuw-text-secondary)', maxWidth: 420 }}>
            Something went wrong while loading it. Your data is safe — try again, or open another section from the menu.
          </p>
          {error.digest && <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--tuw-text-secondary)' }}>Reference: <code>{error.digest}</code></p>}
        </div>
        <div className="flex gap-[8px] flex-wrap justify-center">
          <Button variant="primary" size="md" icon={<RefreshCw size={16} />} onClick={() => reset()}>Try again</Button>
          <LinkButton href="/dashboard" variant="secondary" size="md" icon={<LayoutDashboard size={16} />}>Go to dashboard</LinkButton>
        </div>
      </div>
    </ContentCard>
  );
}
