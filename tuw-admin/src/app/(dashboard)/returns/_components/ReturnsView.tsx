'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Search, Eye, RotateCcw, PackageCheck, Undo2 } from 'lucide-react';
import type {
  AdminReturnDetail,
  AdminReturnRow,
  AdminReturnStats,
  ReturnStatus,
} from '@tuw/heart/modules/returns';
import {
  StatCard,
  ContentCard,
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  Drawer,
  Pagination,
  FilterPills,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  PageHeader,
  PanelLayout,
  DrawerSection,
  ItemsRow, TableEmptyRow } from '@/components/ui';
import { useToast } from '@/components/providers/ToastProvider';
import {
  getReturnAction,
  listReturnsAction,
  refundReturnAction,
  setReturnItemAction,
  setReturnStatusAction,
} from '@/server/return-actions';






const styles = new Proxy<Record<string, string>>({}, { get: (_t, p) => 'sub-' + String(p) });

type ListResult = { rows: AdminReturnRow[]; total: number; stats: AdminReturnStats };
type StatusFilter = ReturnStatus | 'all';
type TypeFilter = 'exchange' | 'replacement' | 'all';

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

const STATUS_LABEL: Record<ReturnStatus, string> = {
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  pickup_scheduled: 'Pickup scheduled',
  in_transit: 'In transit',
  received: 'Received',
  inspected: 'Inspected',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};
const STATUS_BADGE: Record<ReturnStatus, 'success' | 'warning' | 'info' | 'danger' | 'neutral'> = {
  requested: 'warning',
  approved: 'info',
  rejected: 'danger',
  pickup_scheduled: 'neutral',
  in_transit: 'neutral',
  received: 'warning',
  inspected: 'warning',
  completed: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
};
const TYPE_LABEL: Record<'exchange' | 'replacement', string> = { exchange: 'Exchange', replacement: 'Replacement' };
const REASON_LABEL: Record<string, string> = {
  size_fit: 'Size or fit', wrong_variant: 'Wrong variant chosen', damaged: 'Damaged on arrival',
  misprint: 'Print defect', wrong_item: 'Wrong item received', quality: 'Print quality',
};
const DISPOSITION_LABEL: Record<string, string> = {
  pending: 'Waiting at warehouse', restock: 'Back in stock', scrap: 'Scrapped', return_to_customer: 'Sent back to customer',
  exchange: 'Replaced (exchange)', replacement: 'Reprinted',
};

const MOVE_LABEL: Record<ReturnStatus, string> = {
  requested: 'Reopen',
  approved: 'Approve',
  rejected: 'Reject',
  pickup_scheduled: 'Pickup scheduled',
  in_transit: 'Mark in transit',
  received: 'Mark received',
  inspected: 'Mark inspected',
  completed: 'Complete',
  cancelled: 'Cancel request',
  disputed: 'Mark disputed',
};

export default function ReturnsView({ initial, perms, openRma }: { initial: ListResult; perms: string[]; openRma?: string | undefined }) {
  const { showToast } = useToast();
  const canManage = perms.includes('return.manage');

  const [list, setList] = useState<ListResult>(initial);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusTab, setStatusTab] = useState<StatusFilter>('all');
  const [typeTab, setTypeTab] = useState<TypeFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [detail, setDetail] = useState<AdminReturnDetail | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundMethod, setRefundMethod] = useState<'source' | 'upi' | 'bank_transfer'>('source');
  const [refundDestination, setRefundDestination] = useState('');
  
  const refundKey = useRef<string | null>(null);

  
  const request = useRef(0);
  const openingInFlight = useRef(false);
  const openRequest = useRef(0);
  const load = async (over: Partial<{ q: string; status: StatusFilter; type: TypeFilter; page: number; perPage: number }> = {}) => {
    const mine = ++request.current;
    setLoading(true);
    const result = await listReturnsAction({ q: searchTerm || undefined, status: statusTab, type: typeTab, page: currentPage, perPage: pageSize, ...over });
    if (mine !== request.current) return;
    setLoading(false);
    if (result.ok) setList(result.data);
    else showToast({ type: 'warning', title: 'Could not load returns', description: result.error.message });
  };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => void load(), searchTerm ? 300 : 0);
    return () => clearTimeout(t);
    
  }, [searchTerm, statusTab, typeTab, currentPage, pageSize]);
  useEffect(() => { setCurrentPage(1); }, [searchTerm, statusTab, typeTab]);

  const openReturn = async (row: AdminReturnRow) => {
    if (openingInFlight.current) return;
    openingInFlight.current = true;
    const mine = ++openRequest.current;
    setOpeningId(row.id);
    setNote('');
    setRejecting(false);
    setRejectionReason('');
    setRefundOpen(false);
    try {
      const result = await getReturnAction({ returnId: row.id });
      if (mine !== openRequest.current) return;
      if (result.ok) setDetail(result.data);
      else showToast({ type: 'warning', title: 'Could not open request', description: result.error.message });
    } catch (error) {
      showToast({ type: 'warning', title: 'Could not open request', description: error instanceof Error ? error.message : 'Unexpected error.' });
    } finally {
      openingInFlight.current = false;
      if (mine === openRequest.current) setOpeningId(null);
    }
  };

  
  const linkOpened = useRef(false);
  useEffect(() => {
    if (!openRma || linkOpened.current) return;
    linkOpened.current = true;
    const inList = list.rows.find((r) => r.rmaNumber.toUpperCase() === openRma);
    if (inList) { void openReturn(inList); return; }
    void (async () => {
      const result = await listReturnsAction({ q: openRma, status: 'all', type: 'all', page: 1, perPage: 1 });
      if (result.ok && result.data.rows[0]) void openReturn(result.data.rows[0]);
      else showToast({ type: 'warning', title: 'Request not found', description: `No request matches ${openRma}.` });
    })();
    
  }, [openRma]);

  const refreshDetail = async (id: string) => {
    const result = await getReturnAction({ returnId: id });
    if (result.ok) setDetail(result.data);
  };

  const move = async (to: ReturnStatus) => {
    if (!detail) return;
    if (to === 'rejected' && rejectionReason.trim().length < 3) {
      showToast({ type: 'warning', title: 'Reason required', description: 'The customer reads why the request is refused.' });
      return;
    }
    setBusy(true);
    try {
      const result = await setReturnStatusAction({
        returnId: detail.id, to, note: note || undefined,
        rejectionReason: to === 'rejected' ? rejectionReason : undefined,
      });
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Could not update request', description: result.error.message });
        return;
      }
      const followUp = result.data.replacementOrderNumber;
      showToast({
        type: 'success',
        title: `Marked ${STATUS_LABEL[to].toLowerCase()}`,
        description: to === 'approved'
          ? followUp
            ? detail.type === 'exchange'
              ? `${followUp} created — ${detail.duePaise > 0 ? `the customer pays ${rupees(detail.duePaise)} difference` : 'no difference to collect'}.`
              : `${followUp} created as a free reprint.`
            : 'Request approved.'
          : undefined,
      });
      setRejecting(false);
      setRejectionReason('');
      setNote('');
      await Promise.all([refreshDetail(detail.id), load()]);
    } catch (error) {
      showToast({ type: 'warning', title: 'Could not update request', description: error instanceof Error ? error.message : 'Unexpected error.' });
    } finally {
      setBusy(false);
    }
  };

  const setDisposition = async (itemId: string, disposition: string) => {
    if (!detail) return;
    setBusy(true);
    try {
      const result = await setReturnItemAction({ returnId: detail.id, itemId, disposition: disposition as never });
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Could not set disposition', description: result.error.message });
        return;
      }
      showToast({ type: 'success', title: 'Disposition saved', description: disposition === 'restock' ? 'Stock added back and a movement recorded.' : DISPOSITION_LABEL[disposition] });
      await Promise.all([refreshDetail(detail.id), load()]);
    } catch (error) {
      showToast({ type: 'warning', title: 'Could not set disposition', description: error instanceof Error ? error.message : 'Unexpected error.' });
    } finally {
      setBusy(false);
    }
  };

  const refund = async () => {
    if (!detail) return;
    if (refundMethod !== 'source' && refundDestination.trim().length < 4) {
      showToast({ type: 'warning', title: 'Destination required', description: 'Enter the UPI id or account this payout goes to.' });
      return;
    }
    refundKey.current ??= crypto.randomUUID();
    setBusy(true);
    try {
      const result = await refundReturnAction({
        returnId: detail.id, method: refundMethod, refundKey: refundKey.current,
        destination: refundMethod === 'source' ? undefined : refundDestination.trim(),
      });
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Refund failed', description: result.error.message });
        return;
      }
      showToast({ type: 'success', title: 'Refund issued', description: `${result.data.refundId.slice(0, 8)}… recorded.` });
      refundKey.current = null;
      setRefundOpen(false);
      setRefundDestination('');
      await Promise.all([refreshDetail(detail.id), load()]);
    } catch (error) {
      showToast({ type: 'warning', title: 'Refund failed', description: error instanceof Error ? error.message : 'Unexpected error.' });
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!list.rows.length) {
      showToast({ type: 'warning', title: 'Nothing to export', description: 'No requests match these filters.' });
      return;
    }
    const head = ['RMA', 'Order', 'Customer', 'Email', 'Type', 'Status', 'Items', 'Difference (INR)', 'Due (INR)', 'Created'];
    const body = list.rows.map((r) => [
      r.rmaNumber, r.orderNumber, r.customerName, r.customerEmail, r.type, r.status,
      String(r.itemCount), (r.priceDifferencePaise / 100).toFixed(2), (r.duePaise / 100).toFixed(2), r.createdAt,
    ]);
    const csv = [head, ...body].map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `returns-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const stats = list.stats;
  const totalPages = Math.max(1, Math.ceil(list.total / pageSize));
  const decidable = detail ? detail.allowedNext.filter((s) => s !== 'cancelled') : [];
  const canCancelHere = detail ? detail.allowedNext.includes('cancelled') : false;
  const linesLocked = detail ? ['requested', 'rejected', 'cancelled'].includes(detail.status) : true;

  return (
    <>
      <PageHeader
        title="Returns & exchanges"
        actions={
          <Button variant="secondary" size="md" icon={<Download size={16} />} onClick={exportCsv}>
            <span>Export CSV</span>
          </Button>
        }
      />

      <div className={styles.statGrid}>
        <StatCard label="Awaiting decision" value={String(stats.requested)} subtitle="Needs an approve or reject" trendType={stats.requested > 0 ? 'down' : 'up'} hoverable />
        <StatCard label="Approved" value={String(stats.approved)} subtitle="Follow-up order created" trendType="neutral" hoverable />
        <StatCard label="In motion" value={String(stats.inFlight)} subtitle="Pickup, transit, received, inspected" trendType="neutral" hoverable />
        <StatCard label="Completed" value={String(stats.completed)} subtitle={`${stats.rejected} rejected · ${stats.total} all time`} trendType="up" hoverable />
      </div>

      <ContentCard>
        <PanelLayout
          scrollable={false}
          header={
            <div className="flex flex-col gap-[12px] mb-[20px]">
              <div className="flex justify-between items-center flex-wrap gap-[12px]">
                <FilterPills
                  variant="pills"
                  ariaLabel="Return status tabs"
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'requested', label: 'Requested' },
                    { value: 'approved', label: 'Approved' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'rejected', label: 'Rejected' },
                  ]}
                  value={statusTab}
                  onChange={(v) => setStatusTab(v as StatusFilter)}
                />
                <div className="max-w-[360px] w-full">
                  <Input placeholder="Search RMA, order #, name or email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} prefixIcon={<Search size={16} />} aria-label="Search returns" />
                </div>
              </div>
              <FilterPills
                variant="pills"
                ariaLabel="Request type"
                options={[
                  { value: 'all', label: 'Exchanges & replacements' },
                  { value: 'exchange', label: 'Exchanges' },
                  { value: 'replacement', label: 'Replacements' },
                ]}
                value={typeTab}
                onChange={(v) => setTypeTab(v as TypeFilter)}
              />
            </div>
          }
          footer={
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={list.total}
              pageSize={pageSize}
              pageSizeOptions={[10, 20, 50]}
              onPageSizeChange={(n) => { setPageSize(n); setCurrentPage(1); }}
            />
          }
        >
          <Table label="Return requests" aria-busy={loading || Boolean(openingId)}>
            <TableHeader>
              <TableRow hoverable={false}>
                <TableHead>RMA</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Difference</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.rows.length === 0 ? (
                <TableEmptyRow
                  colSpan={9}
                  loading={loading}
                  filtered
                  filteredTitle="No return requests here"
                  filteredDescription="Requests customers raise from their orders appear here. Try another tab or clear the search."
                  title="No return requests yet"
                />
              ) : list.rows.map((row) => (
                <TableRow key={row.id} onClick={() => void openReturn(row)}>
                  <TableCell><span style={{ fontWeight: 600, fontFamily: 'ui-monospace, monospace' }}>{row.rmaNumber}</span></TableCell>
                  <TableCell>{row.orderNumber}</TableCell>
                  <TableCell>
                    <div className="text-[13px] font-semibold">{row.customerName}</div>
                    <div className="text-[12px] text-secondary">{row.customerEmail}</div>
                  </TableCell>
                  <TableCell>{TYPE_LABEL[row.type]}</TableCell>
                  <TableCell>{row.itemCount}</TableCell>
                  <TableCell>
                    <div className="tuw-tabular-nums">{row.priceDifferencePaise === 0 ? '—' : rupees(row.priceDifferencePaise)}</div>
                    {row.duePaise > 0 && <div style={{ fontSize: 12, color: 'var(--tuw-warning-600, #B45309)' }}>{rupees(row.duePaise)} due</div>}
                  </TableCell>
                  <TableCell><Badge variant={STATUS_BADGE[row.status]}>{STATUS_LABEL[row.status]}</Badge></TableCell>
                  <TableCell><span className="text-[12px] text-secondary">{when(row.createdAt)}</span></TableCell>
                  <TableCell align="right">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Eye size={14} />}
                      disabled={openingId === row.id}
                      onClick={(e) => { e.stopPropagation(); void openReturn(row); }}
                    >
                      {openingId === row.id ? 'Opening…' : 'Review'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </PanelLayout>
      </ContentCard>

      <Drawer
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Return ${detail.rmaNumber}` : 'Return Detail'}
        subtitle={detail ? `${detail.orderNumber} · requested ${when(detail.createdAt)}` : undefined}
        width="560px"
        footer={
          detail && (
            <div className="flex flex-col gap-[10px] w-full">
              {!canManage ? (
                <p className="text-[12px] text-secondary m-0">
                  Read-only: approving, restocking and refunding need the return.manage permission.
                </p>
              ) : refundOpen ? (
                <div className="flex flex-col gap-[10px]">
                  <Select
                    label="Refund method"
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as typeof refundMethod)}
                    options={[
                      { value: 'source', label: 'Original payment method' },
                      { value: 'upi', label: 'UPI transfer' },
                      { value: 'bank_transfer', label: 'Bank transfer' },
                    ]}
                  />
                  {refundMethod !== 'source' && (
                    <Input
                      label={refundMethod === 'upi' ? 'UPI id' : 'Account and IFSC'}
                      placeholder={refundMethod === 'upi' ? 'name@bank' : 'Acct … / IFSC …'}
                      value={refundDestination}
                      onChange={(e) => setRefundDestination(e.target.value)}
                      maxLength={60}
                    />
                  )}
                  <p className="text-[12px] text-secondary m-0">
                    Only a masked destination is stored.
                  </p>
                  <div className="flex gap-[8px] flex-wrap">
                    <Button variant="danger" size="sm" disabled={busy} onClick={() => void refund()}>{busy ? 'Refunding…' : 'Issue refund'}</Button>
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => { setRefundOpen(false); refundKey.current = null; }}>Not now</Button>
                  </div>
                </div>
              ) : rejecting ? (
                <div className="flex flex-col gap-[8px]">
                  <Textarea
                    label="Why is it refused? (the customer sees this)"
                    placeholder="e.g. Photos show the print is undamaged; outside the 7-day window."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    maxLength={255}
                    rows={3}
                  />
                  <div className="flex gap-[8px] flex-wrap">
                    <Button variant="danger" size="sm" disabled={busy || rejectionReason.trim().length < 3} onClick={() => void move('rejected')}>
                      {busy ? 'Rejecting…' : 'Reject request'}
                    </Button>
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => setRejecting(false)}>Back</Button>
                  </div>
                </div>
              ) : (
                <>
                  {detail.allowedNext.length > 0 && (
                    <Input label="Note for the history (optional)" placeholder="e.g. Pickup booked with Blue Dart" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
                  )}
                  <div className="flex gap-[8px] flex-wrap justify-between">
                    <div className="flex gap-[8px] flex-wrap">
                      {canCancelHere && (
                        <Button variant="secondary" size="sm" disabled={busy} onClick={() => void move('cancelled')}>Cancel request</Button>
                      )}
                      {detail.allowedNext.includes('rejected') && (
                        <Button variant="secondary" size="sm" disabled={busy} icon={<Undo2 size={14} />} onClick={() => setRejecting(true)}>Reject</Button>
                      )}
                      {!detail.refundId && !linesLocked && (
                        <Button variant="secondary" size="sm" disabled={busy} onClick={() => setRefundOpen(true)}>Refund instead</Button>
                      )}
                    </div>
                    <div className="flex gap-[8px] flex-wrap">
                      {decidable.filter((s) => s !== 'rejected').map((to) => (
                        <Button
                          key={to}
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          icon={to === 'approved' ? <PackageCheck size={14} /> : to === 'completed' ? <RotateCcw size={14} /> : undefined}
                          onClick={() => void move(to)}
                        >
                          {busy ? 'Saving…' : MOVE_LABEL[to]}
                        </Button>
                      ))}
                    </div>
                  </div>
                  {detail.status === 'approved' && detail.duePaise > 0 && (
                    <p className="text-[12px] text-secondary m-0">
                      {rupees(detail.duePaise)} difference is due from the customer on {detail.replacementOrderNumber}; the customer pays it from their account page.
                    </p>
                  )}
                </>
              )}
            </div>
          )
        }
      >
        {detail && (
          <div className="flex flex-col gap-[24px]">
            <div className="flex gap-[16px] items-start flex-wrap">
              <div>
                <span className="text-[11px] uppercase text-secondary block">Status</span>
                <Badge variant={STATUS_BADGE[detail.status]}>{STATUS_LABEL[detail.status]}</Badge>
              </div>
              <div>
                <span className="text-[11px] uppercase text-secondary block">Type</span>
                <Badge variant="info">{TYPE_LABEL[detail.type]}</Badge>
                <div className="text-[12px] text-secondary mt-[4px]">Resolution: {detail.resolution}</div>
              </div>
              <div>
                <span className="text-[11px] uppercase text-secondary block">Difference</span>
                <span className="tuw-tabular-nums" style={{ fontSize: 14, fontWeight: 600 }}>{detail.priceDifferencePaise === 0 ? 'None' : rupees(detail.priceDifferencePaise)}</span>
                {detail.duePaise > 0 && <div style={{ fontSize: 12, color: 'var(--tuw-warning-600, #B45309)' }}>{rupees(detail.duePaise)} unpaid</div>}
              </div>
              {detail.refundId && (
                <div>
                  <span className="text-[11px] uppercase text-secondary block">Refund</span>
                  <Badge variant="success">Issued</Badge>
                  <div style={{ fontSize: 12, color: 'var(--tuw-text-secondary, #5D6772)', marginTop: 4, fontFamily: 'ui-monospace, monospace' }}>{detail.refundId.slice(0, 8)}…</div>
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, fontSize: 13 }}>
              <div>
                <div className="text-[11px] uppercase text-secondary">Customer</div>
                <div className="font-semibold">{detail.customerName}</div>
                <div className="text-secondary">{detail.customerEmail || '—'}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-secondary">Order</div>
                <div className="font-semibold">{detail.orderNumber}</div>
                <div className="text-secondary">{detail.orderStatus} · delivered {detail.deliveredAt ? when(detail.deliveredAt) : '—'}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-secondary">Pickup</div>
                <div className="font-semibold">{detail.carrier || 'Not booked'}</div>
                <div className="text-secondary">{detail.trackingNumber || '—'}</div>
              </div>
            </div>

            {detail.customerNote && (
              <DrawerSection title="Customer's Note" titleGap={8}>
                <p style={{ fontSize: 13, margin: 0, color: 'var(--tuw-text-primary, #262626)', whiteSpace: 'pre-wrap' }}>{detail.customerNote}</p>
              </DrawerSection>
            )}

            {detail.rejectionReason && (
              <DrawerSection title="Refusal reason" titleGap={8}>
                <p style={{ fontSize: 13, margin: 0, color: 'var(--tuw-danger-700, #B91C1C)' }}>{detail.rejectionReason}</p>
              </DrawerSection>
            )}

            <DrawerSection title={`Items (${detail.lines.length})`} titleGap={12}>
              <div className="flex flex-col gap-[10px]">
                {detail.lines.map((line) => (
                  <ItemsRow
                    key={line.id}
                    left={
                      <div>
                        <div className="text-[14px] font-semibold text-primary">{line.productName}</div>
                        <div className="text-[12px] text-secondary">
                          {line.variantLabel} · Qty {line.qty} · {REASON_LABEL[line.reasonCode] ?? line.reasonCode}
                        </div>
                        {line.exchangeVariantLabel && (
                          <div className="text-[12px] text-secondary">Wants instead: {line.exchangeVariantLabel}</div>
                        )}
                        {line.conditionNote && (
                          <div className="text-[12px] text-secondary mt-[2px]">“{line.conditionNote}”</div>
                        )}
                      </div>
                    }
                    right={
                      <div className="min-w-[170px]">
                        {canManage && !linesLocked ? (
                          <Select
                            aria-label={`Disposition for ${line.productName}`}
                            value={line.disposition}
                            disabled={busy}
                            onChange={(e) => void setDisposition(line.id, e.target.value)}
                            options={[
                              { value: 'pending', label: 'Waiting at warehouse' },
                              { value: 'restock', label: 'Restock (adds stock)' },
                              { value: 'scrap', label: 'Scrap' },
                              { value: 'return_to_customer', label: 'Send back to customer' },
                            ]}
                          />
                        ) : (
                          <Badge variant={line.disposition === 'restock' ? 'success' : 'neutral'}>{DISPOSITION_LABEL[line.disposition] ?? line.disposition}</Badge>
                        )}
                      </div>
                    }
                  />
                ))}
              </div>
            </DrawerSection>

            <DrawerSection title={`Evidence (${detail.evidence.length})`} titleGap={12}>
              {detail.evidence.length === 0 ? (
                <p className="text-[13px] m-0 text-secondary">No photos attached.</p>
              ) : (
                <div className="flex flex-col gap-[8px]">
                  {detail.evidence.map((file) => (
                    <div key={file.id} className="flex justify-between gap-[12px] text-[13px]">
                      <span>{file.filename ?? 'Photo'}</span>
                      <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, color: 'var(--tuw-text-secondary, #5D6772)' }} title={file.url}>{file.url}</span>
                    </div>
                  ))}
                  {detail.evidence.some((f) => f.url.startsWith('demo:')) && (
                    <p className="text-[12px] m-0 text-secondary">
                      Photo uploads aren’t connected yet, so only the file names were recorded.
                    </p>
                  )}
                </div>
              )}
            </DrawerSection>

            <DrawerSection title={`History (${detail.history.length})`} titleGap={12}>
              <div className="flex flex-col gap-[8px]">
                {detail.history.map((h, i) => (
                  <div key={`${h.at}-${i}`} className="text-[12px] flex gap-[8px] flex-wrap">
                    <span className="text-secondary min-w-[140px]">{when(h.at)}</span>
                    <span className="font-semibold">{h.from ? `${STATUS_LABEL[h.from as ReturnStatus] ?? h.from} → ` : ''}{STATUS_LABEL[h.to as ReturnStatus] ?? h.to}</span>
                    <span className="text-secondary">{h.actor}{h.note ? ` — ${h.note}` : ''}</span>
                  </div>
                ))}
              </div>
            </DrawerSection>
          </div>
        )}
      </Drawer>
    </>
  );
}
