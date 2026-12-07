'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { UserPlus, Download, Search, MapPin, Phone, Mail, Plus } from 'lucide-react';
import { StatCard, ContentCard, Button, Badge, Input, Drawer, Pagination, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, PageHeader, DrawerSection, TableEmptyRow } from '@/components/ui';
import type { CustomerSummary, CustomerNote, Address, Household } from '@tuw/heart/modules/customers';
import { addCustomerNoteAction, createCustomerAction } from '@/server/customer-actions';
import CustomerProfileBody, { type CustomerHistory } from './CustomerProfileBody';

const styles = new Proxy<Record<string, string>>({}, { get: (_t, p) => 'sub-' + String(p) });

interface CustomersViewProps {
  list: { data: CustomerSummary[]; total: number; page: number; perPage: number };
  stats: { total: number; vip: number; lifetimeValuePaise: number; avgOrders: number };
  detail: { summary: CustomerSummary | null; addresses: Address[]; household: Household | null; notes: CustomerNote[] } | null;
  history: CustomerHistory | null;
  storefrontOrigin: string;
  selectedId: string | null;
  query: string;
}

const inr = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium' });




export default function CustomersView({ list, stats, detail, history, storefrontOrigin, selectedId, query }: CustomersViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isNavigating, startTransition] = useTransition();
  const [searchTerm, setSearchTerm] = useState(query);
  const [newNote, setNewNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [createKey, setCreateKey] = useState('');
  const [createMsg, setCreateMsg] = useState<{ tone: 'error' | 'ok'; text: string; link?: string | undefined } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ name: '', email: '', phone: '', initialNote: '' });

  const setParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) if (v === null || v === '') next.delete(k); else next.set(k, v);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  
  useEffect(() => {
    if (searchTerm === query) return;
    const t = setTimeout(() => setParams({ q: searchTerm, page: null }), 300);
    return () => clearTimeout(t);
    
  }, [searchTerm]);

  
  
  const [openId, setOpenId] = useState(selectedId);
  useEffect(() => setOpenId(selectedId), [selectedId]);
  const openProfile = (id: string | null) => { setOpenId(id); setParams({ customer: id }); };
  const ready = Boolean(openId) && detail?.summary?.profileId === openId;
  useEffect(() => setSavedNotes(null), [detail]); 
  const selectedCustomer = (ready ? detail!.summary : null) ?? list.data.find((c) => c.profileId === openId) ?? null;
  const defaultAddress = ready ? (detail!.addresses.find((a) => a.isDefault) ?? detail!.addresses[0] ?? null) : null;
  
  const [savedNotes, setSavedNotes] = useState<{ profileId: string; notes: CustomerNote[] } | null>(null);
  const notes = savedNotes?.profileId === openId ? savedNotes.notes : ready ? detail!.notes : [];
  const totalPages = Math.max(1, Math.ceil(list.total / list.perPage));

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openId || !newNote.trim() || pending) return;
    setPending(true);
    try {
      const result = await addCustomerNoteAction({ profileId: openId, note: newNote });
      if (!result.ok) return setNoteError(result.error.message);
      setNoteError(null);
      setNewNote('');
      setSavedNotes({ profileId: openId, notes: result.data });
    } catch {
      setNoteError('The note could not be saved. Please try again.');
    } finally {
      setPending(false);
    }
  };

  const openCreate = () => {
    setCreateKey(crypto.randomUUID());
    setCreateMsg(null);
    setFieldErrors({});
    setIsAddModalOpen(true);
  };

  const handleCreateCustomer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const result = await createCustomerAction({ ...newCustomerForm, idempotencyKey: createKey });
      if (!result.ok) {
        
        setFieldErrors(Object.fromEntries(result.error.details.filter((d) => d.field).map((d) => [d.field!, d.message])));
        return setCreateMsg({ tone: 'error', text: result.error.message });
      }
      setFieldErrors({});
      setIsAddModalOpen(false);
      setCreateMsg({
        tone: 'ok',
        text: result.data.devLink ? `${newCustomerForm.email} was created. Email is not connected yet (development) — set-password link:` : `${newCustomerForm.email} was created and emailed a link to set a password.`,
        link: result.data.devLink ?? undefined,
      });
      setNewCustomerForm({ name: '', email: '', phone: '', initialNote: '' });
      router.refresh();
    } catch {
      setCreateMsg({ tone: 'error', text: 'The customer could not be created. Please try again.' });
    } finally {
      setPending(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Name', 'Email', 'Phone', 'Tier', 'Total Orders', 'Total Spent (INR)', 'City', 'Joined'];
    const rows = list.data.map((c) => [`"${c.name}"`, c.email ?? '', `"${c.phone ?? ''}"`, c.tier, c.orderCount, (c.totalSpentPaise / 100).toFixed(2), `"${c.city ?? ''}"`, c.joinedAt.slice(0, 10)]);
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `tuw_customers_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
      <PageHeader
        title="Customers"
        actions={
          <>
            <Button variant="secondary" size="md" icon={<Download size={16} />} onClick={handleExportCSV}>
              <span>Export CSV</span>
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={<UserPlus size={16} />}
              onClick={openCreate}
            >
              <span>Add customer</span>
            </Button>
          </>
        }
      />

      {createMsg?.tone === 'ok' && (
        <div role="status" style={{ padding: 12, borderRadius: 8, fontSize: 13, background: 'var(--tuw-bg-subtle, #F5F6F7)' }}>
          {createMsg.text}{' '}{createMsg.link && <a href={createMsg.link} className="font-semibold underline break-all">{createMsg.link}</a>}
        </div>
      )}

      <div className={styles.statGrid}>
        <StatCard label="Total customers" value={String(stats.total)} trend="Customer accounts" trendType="up" hoverable />
        <StatCard label="VIP customers" value={String(stats.vip)} subtitle="₹25,000+ or 8+ orders" trendType="up" hoverable />
        <StatCard label="Lifetime value" value={inr(stats.lifetimeValuePaise)} trend="Paid orders, lifetime" trendType="up" hoverable />
        <StatCard label="Average order count" value={stats.avgOrders.toFixed(1)} subtitle="Orders per account" trendType="neutral" hoverable />
      </div>

      <ContentCard>
        <div className="flex justify-between items-center flex-wrap gap-[16px] mb-[20px]">
          <div className="max-w-[360px] w-full">
            <Input
              placeholder="Search by name, email, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              prefixIcon={<Search size={16} />}
            />
          </div>
          <span className="text-[13px] text-secondary">
            {isNavigating ? 'Searching…' : <>Showing <strong>{list.total}</strong> {list.total === 1 ? 'customer' : 'customers'}</>}
          </span>
        </div>

        <Table label="Customers">
          <TableHeader>
            <TableRow hoverable={false}>
              <TableHead style={{ padding: '12px 16px' }}>Customer</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Tier</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Location</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'center' }}>Orders</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Total spent</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.data.length === 0 ? (
              <TableEmptyRow
                colSpan={6}
                filtered={Boolean(query)}
                title="No customers yet"
                description="Customers appear when they create an account or check out. You can also add one yourself."
                actionLabel="Add customer"
                onAction={openCreate}
                filteredTitle={`No customers match “${query}”`}
              />
            ) : (
              list.data.map((customer) => (
                <TableRow
                  key={customer.profileId}
                  onClick={() => openProfile(customer.profileId)}
                  style={{ cursor: 'pointer' }}
                >
                  <TableCell style={{ padding: '14px 16px' }}>
                    <div className="text-[14px] font-semibold text-primary">
                      {customer.name}
                    </div>
                    <div className="text-[12px] text-secondary">
                      {customer.email}
                    </div>
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px' }}>
                    <Badge variant={customer.tier === 'VIP Customer' ? 'success' : 'info'}>
                      {customer.tier}
                    </Badge>
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px', fontSize: 13, color: 'var(--tuw-text-secondary, #5D6772)' }}>
                    {customer.city ?? '—'}
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px', fontSize: 14, textAlign: 'center', color: 'var(--tuw-text-primary, #262626)' }}>
                    {customer.orderCount}
                  </TableCell>
                  <TableCell className="tuw-tabular-nums" style={{ padding: '14px 16px', fontSize: 14, fontWeight: 600, color: 'var(--tuw-text-primary, #262626)', textAlign: 'right' }}>
                    {inr(customer.totalSpentPaise)}
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openProfile(customer.profileId); }}>
                      View profile
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <Pagination
          currentPage={list.page}
          totalPages={totalPages}
          onPageChange={(p) => setParams({ page: String(p) })}
          totalItems={list.total}
          pageSize={list.perPage}
          pageSizeOptions={[5, 10, 20]}
          onPageSizeChange={(newSize) => setParams({ perPage: String(newSize), page: null })}
        />
      </ContentCard>

      {}
      <Drawer
        isOpen={Boolean(openId)}
        onClose={() => openProfile(null)}
        title={selectedCustomer ? selectedCustomer.name : 'Customer profile'}
        subtitle={selectedCustomer ? 'Customer profile' : openId && !isNavigating ? 'Customer not found' : ''}
      >
        {selectedCustomer && (
          <CustomerProfileBody
            customer={selectedCustomer}
            ready={ready}
            addresses={ready ? detail!.addresses : []}
            household={ready ? detail!.household : null}
            notes={notes}
            history={history && history.profileId === openId ? history : null}
            storefrontOrigin={storefrontOrigin}
            newNote={newNote}
            setNewNote={setNewNote}
            noteError={noteError}
            pending={pending}
            onAddNote={handleAddNote}
          />
        )}
      </Drawer>

      {}
      <Drawer
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add new customer"
        subtitle="Creates the account and emails the customer a link to set their password."
        width="540px"
        footer={
          <>
            <Button variant="secondary" size="md" type="button" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" form="customer-create-form" disabled={pending}>
              {pending ? 'Creating…' : 'Create customer'}
            </Button>
          </>
        }
      >
        <form id="customer-create-form" onSubmit={handleCreateCustomer} className="flex flex-col gap-[16px]" noValidate>
          {createMsg?.tone === 'error' && <p role="alert" className="m-0 text-[13px] text-error-text">{createMsg.text}</p>}
          <Input
            label="Full Name"
            placeholder="e.g. Maya Krishnan"
            value={newCustomerForm.name}
            onChange={(e) => setNewCustomerForm({ ...newCustomerForm, name: e.target.value })}
            error={fieldErrors.name}
            required
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Input
              label="Email Address"
              type="email"
              placeholder="e.g. maya@example.com"
              value={newCustomerForm.email}
              onChange={(e) => setNewCustomerForm({ ...newCustomerForm, email: e.target.value })}
              error={fieldErrors.email}
              required
            />
            <Input
              label="Phone Number"
              placeholder="e.g. +91 98765 43210"
              value={newCustomerForm.phone}
              onChange={(e) => setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })}
              error={fieldErrors.phone}
            />
          </div>

          <Input
            label="Initial Staff Note (Optional)"
            placeholder="e.g. Inquired via slow luxury collection launch"
            value={newCustomerForm.initialNote}
            onChange={(e) => setNewCustomerForm({ ...newCustomerForm, initialNote: e.target.value })}
            error={fieldErrors.initialNote}
          />
        </form>
      </Drawer>
    </>
  );
}
