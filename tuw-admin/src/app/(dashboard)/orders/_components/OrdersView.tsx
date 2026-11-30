'use client';

import OrderDetailBody from './OrderDetailBody';
import React, { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Download, Search, Eye, RotateCcw, Printer, ChevronDown } from 'lucide-react';
import type { AdminOrderDetail, AdminOrderRow, AdminOrderStats, AdminOrderTab, OrderStatus } from '@tuw/heart/modules/orders';
import {
  StatCard,
  ContentCard,
  Button,
  Badge,
  Checkbox,
  Input,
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
  DropdownMenu,
  PanelLayout, TableEmptyRow } from '@/components/ui';
import { useToast } from '@/components/providers/ToastProvider';
import { getOrderAction, listOrdersAction, setOrderStatusAction, setOrdersStatusAction } from '@/server/order-actions';





const styles = new Proxy<Record<string, string>>({}, { get: (_t, p) => 'sub-' + String(p) });

type ListResult = { rows: AdminOrderRow[]; total: number; stats: AdminOrderStats };

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Placed · awaiting confirmation', confirmed: 'Confirmed · queued for print', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', failed: 'Partner sync failed', refunded: 'Refunded',
};
const STATUS_BADGE: Record<OrderStatus, 'success' | 'warning' | 'info' | 'danger' | 'neutral'> = {
  pending: 'warning', confirmed: 'neutral', processing: 'warning', shipped: 'success', delivered: 'info', cancelled: 'neutral', failed: 'danger', refunded: 'neutral',
};
const PAYMENT_LABEL: Record<AdminOrderRow['paymentStatus'], string> = { paid: 'Paid', pending: 'Pending', failed: 'Failed', refunded: 'Refunded' };
const PAYMENT_BADGE: Record<AdminOrderRow['paymentStatus'], 'success' | 'warning' | 'danger' | 'neutral'> = { paid: 'success', pending: 'warning', failed: 'danger', refunded: 'neutral' };
const METHOD_LABEL: Record<string, string> = { card: 'Card', upi: 'UPI', cod: 'Cash on delivery', netbanking: 'Netbanking', wallet: 'Wallet' };

const MOVE_LABEL: Partial<Record<OrderStatus, string>> = { confirmed: 'Confirm order', processing: 'Mark processing', shipped: 'Mark shipped', delivered: 'Mark delivered', cancelled: 'Cancel order' };


export default function OrdersView({ initial, perms, openOrder: openFromLink, query, tab, page: pageParam, perPage, storefrontOrigin }: {
  storefrontOrigin: string;
  initial: ListResult;
  perms: string[];
  openOrder?: string;
  query: string;
  tab: AdminOrderTab;
  page: number;
  perPage: number;
}) {
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isNavigating, startTransition] = useTransition();
  const canUpdate = perms.includes('order.update_status');
  const canRefund = perms.includes('order.refund');

  
  
  
  const list = initial;
  const [searchTerm, setSearchTerm] = useState(query);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [detail, setDetail] = useState<AdminOrderDetail | null>(null);
  const [detailUpdatedAt, setDetailUpdatedAt] = useState<number | null>(null);
  // Live drawer: re-read the open order every 15s while the tab is visible,
  // so status moves, payments and tracking made elsewhere show up on their own.
  const openNumber = detail?.orderNumber ?? null;
  useEffect(() => {
    if (!openNumber) return;
    setDetailUpdatedAt(Date.now());
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      const result = await getOrderAction({ orderNumber: openNumber });
      if (result.ok) {
        setDetail((d) => (d && d.orderNumber === openNumber ? result.data : d));
        setDetailUpdatedAt(Date.now());
      }
    };
    const id = window.setInterval(() => void tick(), 15_000);
    const onVisible = () => { if (document.visibilityState === 'visible') void tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [openNumber]);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  // Courier + tracking, asked for when the next step is "Mark shipped".
  const [shipCarrier, setShipCarrier] = useState('');
  const [shipTracking, setShipTracking] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [moving, setMoving] = useState(false);

  
  
  const paramsRef = useRef(params);
  useEffect(() => { paramsRef.current = params; }, [params]);
  const setParams = (patch: Record<string, string | number | null>) => {
    const next = new URLSearchParams(paramsRef.current.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  
  useEffect(() => {
    if (searchTerm === query) return;
    const t = setTimeout(() => setParams({ q: searchTerm || null, page: null }), 300);
    return () => clearTimeout(t);
    
  }, [searchTerm, query]);

  const rows = list.rows;
  const totalPages = Math.max(1, Math.ceil(list.total / perPage));
  const pageIds = rows.map((o) => o.orderNumber);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id));
  const toggleId = (id: string) => setSelectedIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const togglePage = () => setSelectedIds((prev) => {
    const next = new Set(prev);
    if (pageIds.every((id) => next.has(id))) pageIds.forEach((id) => next.delete(id));
    else pageIds.forEach((id) => next.add(id));
    return next;
  });
  const clearSelection = () => setSelectedIds(new Set());

  const openOrder = async (orderNumber: string) => {
    if (openingId) return;
    setOpeningId(orderNumber);
    try {
      const result = await getOrderAction({ orderNumber });
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Could not open order', description: result.error.message });
        return;
      }
      setNote('');
      setConfirmCancel(false);
      setShipCarrier('');
      setShipTracking('');
      setDetail(result.data);
    } catch {
      showToast({ type: 'warning', title: 'Could not open order', description: 'The request failed. Please try again.' });
    } finally {
      setOpeningId(null);
    }
  };

  
  useEffect(() => {
    if (openFromLink) void openOrder(openFromLink);
    
  }, [openFromLink]);

  const move = async (to: OrderStatus) => {
    if (!detail) return;
    setMoving(true);
    try {
      const result = await setOrderStatusAction({
        orderNumber: detail.orderNumber,
        to,
        note: note || undefined,
        ...(to === 'shipped' ? { carrier: shipCarrier.trim() || undefined, trackingNumber: shipTracking.trim() || undefined } : {}),
      });
      setConfirmCancel(false);
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Status not changed', description: result.error.message });
        return;
      }
      setDetail(result.data);
      setNote('');
      setShipCarrier('');
      setShipTracking('');
      showToast({ type: 'success', title: 'Order updated', description: `${detail.orderNumber} is now ${STATUS_LABEL[to].toLowerCase()}${to === 'cancelled' && result.data.paymentStatus === 'refunded' ? ' and refunded' : ''}.` });
      router.refresh();
    } catch {
      showToast({ type: 'warning', title: 'Status not changed', description: 'The request failed. Please try again.' });
    } finally {
      setMoving(false);
    }
  };

  const toCsv = (data: AdminOrderRow[]) => {
    const headers = ['Order', 'Date', 'Customer', 'Email', 'Status', 'Payment', 'Method', 'Total', 'Paid', 'Refunded', 'Items'];
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const body = data.map((o) => [o.orderNumber, when(o.createdAt), o.customerName, o.customerEmail, o.status, o.paymentStatus, o.paymentMethod ?? '', (o.totalPaise / 100).toFixed(2), (o.paidPaise / 100).toFixed(2), (o.refundedPaise / 100).toFixed(2), o.itemCount].map(cell).join(','));
    const url = URL.createObjectURL(new Blob([[headers.join(','), ...body].join('\n')], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `tuw_orders_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const handleExportCSV = async () => {
    try {
      const result = await listOrdersAction({ q: searchTerm || undefined, tab, page: 1, perPage: 5000 });
      if (!result.ok) return showToast({ type: 'warning', title: 'Export failed', description: result.error.message });
      toCsv(result.data.rows);
      showToast({ type: 'success', title: 'Orders exported', description: `${result.data.rows.length} order${result.data.rows.length === 1 ? '' : 's'} saved as CSV.` });
    } catch {
      showToast({ type: 'warning', title: 'Export failed', description: 'The request failed. Please try again.' });
    }
  };
  const handleExportSelected = () => {
    toCsv(rows.filter((o) => selectedIds.has(o.orderNumber)));
    clearSelection();
  };
  // Printable order list for the packing table: opens the browser print dialog.
  const handlePrintSelected = () => {
    const picked = rows.filter((o) => selectedIds.has(o.orderNumber));
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      showToast({ type: 'warning', title: 'Pop-up blocked', description: 'Allow pop-ups for this site to print the order list.' });
      return;
    }
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Orders to pack</title><style>
      body{font-family:system-ui,sans-serif;margin:32px;color:#262626}h1{font-size:18px;margin:0 0 4px}p{color:#5D6772;font-size:12px;margin:0 0 16px}
      table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:8px;border-bottom:1px solid #E9E9E9}th{font-size:11px;text-transform:uppercase;color:#5D6772}
      td.n{text-align:right;font-variant-numeric:tabular-nums}</style></head><body>
      <h1>Orders to pack (${picked.length})</h1><p>Printed ${esc(new Date().toLocaleString('en-IN'))}</p>
      <table><thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Status</th><th class="n">Items</th><th class="n">Total</th></tr></thead><tbody>
      ${picked.map((o) => `<tr><td>${esc(o.orderNumber)}</td><td>${esc(when(o.createdAt))}</td><td>${esc(o.customerName)}<br><small>${esc(o.customerEmail)}</small></td><td>${esc(STATUS_LABEL[o.status])}</td><td class="n">${o.itemCount}</td><td class="n">${esc(rupees(o.totalPaise))}</td></tr>`).join('')}
      </tbody></table></body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleBulkMark = async (value: string) => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (!canUpdate) return showToast({ type: 'warning', title: 'Action restricted', description: 'You do not have permission to update orders.' });
    try {
      const result = await setOrdersStatusAction({ orderNumbers: ids, to: value as OrderStatus });
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Bulk update failed', description: result.error.message });
        return;
      }
      const { updated, refused } = result.data;
      showToast({
        type: refused.length ? 'warning' : 'success',
        title: refused.length ? 'Some Orders Not Changed' : 'Bulk Update Applied',
        description: `${updated.length} marked ${STATUS_LABEL[value as OrderStatus].toLowerCase()}.${refused.length ? ` ${refused.length} refused — ${refused[0]!.orderNumber}: ${refused[0]!.reason}` : ''}`,
      });
      clearSelection();
      router.refresh();
    } catch {
      showToast({ type: 'warning', title: 'Bulk update failed', description: 'The request failed. Please try again.' });
    }
  };

  const stats = list.stats;
  const nextMoves = detail ? detail.allowedNext.filter((s) => s !== 'cancelled') : [];
  const canCancelHere = detail ? detail.allowedNext.includes('cancelled') : false;
  const cancelNeedsRefund = detail ? detail.paymentStatus === 'paid' : false;

  return (
    <>
      <PageHeader
        title="Orders"
        actions={
          <Button variant="secondary" size="md" icon={<Download size={16} />} onClick={() => void handleExportCSV()}>
            <span>Export CSV</span>
          </Button>
        }
      />

      <div className={styles.statGrid}>
        <StatCard label="Total revenue" value={rupees(stats.revenuePaise)} trend={`${stats.total} orders recorded`} trendType="up" hoverable />
        <StatCard label="Active queue" value={String(stats.activeQueue)} subtitle="Pending, confirmed & processing" trendType="neutral" hoverable />
        <StatCard label="Delivered" value={String(stats.delivered)} trend="Successful completions" trendType="up" hoverable />
        <StatCard label="Operational issues" value={String(stats.issues)} subtitle={stats.issues > 0 ? 'Partner sync failed — retry' : 'No sync errors'} trendType={stats.issues > 0 ? 'down' : 'up'} hoverable />
      </div>

      <ContentCard>
        <PanelLayout
          scrollable={false}
          header={
            <div className="flex flex-col gap-[16px] mb-[20px]">
              <div className="flex justify-between items-center flex-wrap gap-[12px]">
                <FilterPills
                  variant="pills"
                  ariaLabel="Order status tabs"
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'unfulfilled', label: 'Unfulfilled' },
                    { value: 'unpaid', label: 'Unpaid' },
                    { value: 'cancelled', label: 'Cancelled' },
                    { value: 'finished', label: 'Delivered' },
                  ]}
                  value={tab}
                  onChange={(v) => setParams({ tab: v === 'all' ? null : v, page: null })}
                />
                <div className="max-w-[360px] w-full">
                  <Input placeholder="Search by order #, customer, or email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} prefixIcon={<Search size={16} />} aria-label="Search orders" />
                </div>
              </div>
            </div>
          }
          footer={
            <Pagination
              currentPage={pageParam}
              totalPages={totalPages}
              onPageChange={(n) => setParams({ page: n === 1 ? null : n })}
              totalItems={list.total}
              pageSize={perPage}
              pageSizeOptions={[10, 20, 50]}
              onPageSizeChange={(n) => setParams({ perPage: n === 10 ? null : n, page: null })}
            />
          }
        >
          <Table label="Orders" aria-busy={isNavigating}>
            <TableHeader>
              {selectedIds.size > 0 ? (
                <TableRow hoverable={false}>
                  <TableCell colSpan={9} style={{ padding: '6px 16px' }}>
                    <div className="flex items-center gap-[12px] flex-wrap">
                      <Checkbox bare aria-label="Select all orders on this page" checked={allPageSelected} indeterminate={!allPageSelected && somePageSelected} onChange={togglePage} />
                      <span className="text-[13px] font-semibold text-primary">{selectedIds.size} selected</span>
                      <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={handleExportSelected}>Export selected</Button>
                      <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={handlePrintSelected}>Print list</Button>
                      <DropdownMenu
                        ariaLabel="Mark selected orders as"
                        trigger={
                          <Button variant="secondary" size="sm">
                            <span>Mark as</span>
                            <ChevronDown size={14} style={{ marginLeft: 4 }} />
                          </Button>
                        }
                        items={[
                          { value: 'confirmed', label: 'Confirmed' },
                          { value: 'processing', label: 'Processing' },
                          { value: 'shipped', label: 'Shipped' },
                          { value: 'delivered', label: 'Delivered' },
                          { value: 'cancelled', label: 'Cancel orders', danger: true },
                        ]}
                        onSelect={(v) => void handleBulkMark(v)}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                <TableRow hoverable={false}>
                  <TableHead style={{ padding: '12px 16px', width: 44 }}>
                    <Checkbox bare aria-label="Select all orders on this page" checked={allPageSelected} indeterminate={!allPageSelected && somePageSelected} onChange={togglePage} />
                  </TableHead>
                  <TableHead style={{ padding: '12px 16px' }}>Order</TableHead>
                  <TableHead style={{ padding: '12px 16px' }}>Date</TableHead>
                  <TableHead style={{ padding: '12px 16px' }}>Customer</TableHead>
                  <TableHead style={{ padding: '12px 16px' }}>Payment</TableHead>
                  <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Amount</TableHead>
                  <TableHead style={{ padding: '12px 16px' }}>Status</TableHead>
                  <TableHead style={{ padding: '12px 16px' }}>Items</TableHead>
                  <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}><span className="sr-only">Open</span></TableHead>
                </TableRow>
              )}
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableEmptyRow
                  colSpan={9}
                  loading={isNavigating}
                  filtered={list.stats.total > 0}
                  title="No orders yet"
                  description="Orders appear here as soon as a customer checks out."
                  filteredTitle="No orders match"
                />
              ) : (
                rows.map((order) => (
                  <TableRow
                    key={order.orderNumber}
                    onClick={() => void openOrder(order.orderNumber)}
                    style={{ cursor: 'pointer', backgroundColor: selectedIds.has(order.orderNumber) ? 'var(--tuw-bg-canvas, #F7F8F9)' : 'transparent' }}
                  >
                    <TableCell style={{ padding: '14px 16px' }} onClick={(e) => e.stopPropagation()}>
                      <Checkbox bare aria-label={`Select order ${order.orderNumber}`} checked={selectedIds.has(order.orderNumber)} onChange={() => toggleId(order.orderNumber)} />
                    </TableCell>
                    <TableCell style={{ padding: '14px 16px', fontSize: 14, fontWeight: 600, color: 'var(--tuw-action-primary, #7539FF)', whiteSpace: 'nowrap' }}>{order.orderNumber}</TableCell>
                    <TableCell style={{ padding: '14px 16px', fontSize: 13, color: 'var(--tuw-text-secondary, #5D6772)', whiteSpace: 'nowrap' }}>{when(order.createdAt).replace(/, (?=\d{1,2}:\d{2})/, '\n').split('\n').map((part, i) => <div key={i}>{part}</div>)}</TableCell>
                    <TableCell style={{ padding: '14px 16px' }}>
                      <div className="text-[14px] font-medium text-primary">{order.customerName}{order.isGuest ? ' · guest' : ''}</div>
                      <div className="text-[12px] text-secondary">{order.customerEmail}</div>
                    </TableCell>
                    <TableCell style={{ padding: '14px 16px' }}>
                      <Badge variant={PAYMENT_BADGE[order.paymentStatus]}>{PAYMENT_LABEL[order.paymentStatus]}</Badge>
                    </TableCell>
                    <TableCell className="tuw-tabular-nums" style={{ padding: '14px 16px', fontSize: 14, fontWeight: 600, color: 'var(--tuw-text-primary, #262626)', textAlign: 'right' }}>{rupees(order.totalPaise)}</TableCell>
                    <TableCell style={{ padding: '14px 16px' }}>
                      <Badge variant={STATUS_BADGE[order.status]}>{STATUS_LABEL[order.status]}</Badge>
                    </TableCell>
                    <TableCell style={{ padding: '14px 16px', fontSize: 14, color: 'var(--tuw-text-primary, #262626)' }}>{order.itemCount}</TableCell>
                    <TableCell style={{ padding: '14px 12px', textAlign: 'right', width: 56 }}>
                      <button
                        type="button"
                        aria-label={`Open order ${order.orderNumber}`}
                        title="Open order"
                        tabIndex={-1}
                        onClick={(e) => { e.stopPropagation(); void openOrder(order.orderNumber); }}
                        className="inline-flex size-8 items-center justify-center rounded-control border border-subtle bg-surface text-secondary transition-colors hover:text-action-primary hover:border-action-primary cursor-pointer"
                      >
                        {openingId === order.orderNumber ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                      </button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </PanelLayout>
      </ContentCard>

      <Drawer
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Order ${detail.orderNumber}` : 'Order Detail'}
        subtitle={detail ? when(detail.createdAt) : undefined}
        footer={
          detail && canUpdate && (detail.allowedNext.length > 0) && (
            <div className="flex flex-col gap-[10px] w-full">
              {nextMoves.includes('shipped') && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <Input label="Courier" placeholder="e.g. Delhivery" value={shipCarrier} onChange={(e) => setShipCarrier(e.target.value)} maxLength={50} />
                  <Input label="Tracking number" placeholder="e.g. 1234567890" value={shipTracking} onChange={(e) => setShipTracking(e.target.value)} maxLength={100} />
                </div>
              )}
              <Input label="Note for the history (optional)" placeholder="e.g. Out of blanks in XL" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
              {confirmCancel ? (
                <div role="group" aria-label="Confirm cancellation" className="flex gap-[8px] items-center flex-wrap">
                  <span className="text-[13px] text-primary">
                    {cancelNeedsRefund ? `Cancel and refund ${rupees(detail.paidPaise - detail.refundedPaise)} to the original payment?` : 'Cancel this order?'}
                  </span>
                  <Button variant="danger" size="sm" disabled={moving} onClick={() => void move('cancelled')}>{moving ? 'Cancelling…' : 'Yes, cancel'}</Button>
                  <Button variant="secondary" size="sm" disabled={moving} onClick={() => setConfirmCancel(false)}>Keep order</Button>
                </div>
              ) : (
                <div className="flex gap-[8px] justify-between flex-wrap">
                  <div className="flex gap-[8px] flex-wrap">
                    {canCancelHere && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={moving || (cancelNeedsRefund && !canRefund)}
                        title={cancelNeedsRefund && !canRefund ? 'Cancelling a paid order refunds it; you need the refund permission.' : undefined}
                        onClick={() => setConfirmCancel(true)}
                      >
                        Cancel order
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-[8px] flex-wrap">
                    {nextMoves.map((to) => (
                      <Button
                        key={to}
                        variant="primary"
                        size="sm"
                        disabled={moving || (to === 'shipped' && (!shipCarrier.trim() || !shipTracking.trim()))}
                        title={to === 'shipped' && (!shipCarrier.trim() || !shipTracking.trim()) ? 'Add the courier and tracking number first' : undefined}
                        icon={detail.status === 'failed' && to === 'confirmed' ? <RotateCcw size={14} /> : undefined} onClick={() => void move(to)}>
                        {detail.status === 'failed' && to === 'confirmed' ? 'Retry partner sync' : MOVE_LABEL[to]}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {cancelNeedsRefund && !canRefund && canCancelHere && (
                <p className="text-[12px] text-secondary m-0">Cancelling a paid order refunds it, so it needs the refund permission.</p>
              )}
            </div>
          )
        }
      >
        {detail && (
          <OrderDetailBody
            detail={detail}
            storefrontOrigin={storefrontOrigin}
            canRefund={canRefund}
            updatedAt={detailUpdatedAt}
            onRefund={() => router.push(`/refunds?order=${encodeURIComponent(detail.orderNumber)}`)}
          />
        )}
      </Drawer>
    </>
  );
}
