'use client';

import React from 'react';
import { SearchX, Inbox } from 'lucide-react';
import { TableRow, TableCell } from './Table';
import EmptyState from './EmptyState';

export interface TableEmptyRowProps {
  colSpan: number;
  /** True when filters or a search are hiding rows (vs. nothing recorded yet). */
  filtered?: boolean;
  /** Shown when nothing exists yet, e.g. "No orders yet". */
  title: string;
  description?: string;
  /** Shown when filters hide everything. */
  filteredTitle?: string;
  filteredDescription?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  /** Rows are being fetched: shows a quiet loading line instead. */
  loading?: boolean;
}

/** One full-width row for an empty table: "nothing yet" and "no matches" read differently. */
export default function TableEmptyRow({
  colSpan, filtered = false, title, description, filteredTitle = 'No matches', filteredDescription = 'Try a different search or clear the filters.',
  icon, actionLabel, onAction, loading = false,
}: TableEmptyRowProps) {
  return (
    <TableRow hoverable={false}>
      <TableCell colSpan={colSpan} style={{ padding: 0 }}>
        {loading ? (
          <div role="status" style={{ padding: '40px 16px', textAlign: 'center', fontSize: 13, color: 'var(--tuw-text-secondary)' }}>Loading…</div>
        ) : filtered ? (
          <EmptyState icon={<SearchX size={22} />} title={filteredTitle} description={filteredDescription} />
        ) : (
          <EmptyState icon={icon ?? <Inbox size={22} />} title={title} description={description} actionLabel={actionLabel} onAction={onAction} />
        )}
      </TableCell>
    </TableRow>
  );
}
