'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCcw } from 'lucide-react';
import { Button, ContentCard } from '@/components/ui';

/** Browser-only preferences this admin keeps; clearing them restores the defaults. */
const KEYS = ['tuw_admin_open_groups', 'tuw_admin_sidebar_collapsed', 'tuw_admin_v2_product_editor', 'tuw_search_frequent'];

export default function ResetDemoCard() {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const reset = () => {
    for (const key of KEYS) {
      try { localStorage.removeItem(key); } catch { /* storage blocked */ }
    }
    setDone(true);
    router.refresh();
  };
  return (
    <ContentCard>
      <div className="flex justify-between items-center gap-[16px] flex-wrap">
        <div>
          <h2 className="text-[16px] font-semibold text-primary m-0">Reset demo state</h2>
          <p style={{ fontSize: 13, color: 'var(--tuw-text-secondary)', margin: '4px 0 0' }}>
            Clears this browser’s saved admin preferences (sidebar, menu groups, editor layout, recent searches). Store data is not touched.
          </p>
          {done && <p role="status" style={{ fontSize: 13, color: 'var(--tuw-text-success)', margin: '6px 0 0' }}>Done — saved preferences were cleared.</p>}
        </div>
        <Button variant="secondary" size="sm" icon={<RotateCcw size={14} />} onClick={reset}>Reset demo state</Button>
      </div>
    </ContentCard>
  );
}
