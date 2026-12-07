'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ContentCard, StatCard, Badge, Button, Input, Select, Modal, Drawer, Pagination, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, PageHeader, TableEmptyRow } from '@/components/ui';
import { UserPlus, Search, Trash2, AlertTriangle, RotateCcw } from 'lucide-react';
import { inviteStaffAction, removeStaffAction, revokeInviteAction, setStaffRoleAction, setStaffStatusAction } from '@/server/auth-actions';
import type { StaffMember, PendingInvite, StaffRole } from '@tuw/heart/modules/auth';

const ROLE_OPTIONS: { value: StaffRole; label: string }[] = [
  { value: 'admin', label: 'Admin — everything, including team and settings' },
  { value: 'support', label: 'Support — orders and customers, no refunds or prices' },
  { value: 'warehouse', label: 'Warehouse — orders and shipments only' },
];
const roleLabel = (role: string) => role.charAt(0).toUpperCase() + role.slice(1);
const AVATAR_BG = ['#7539FF', '#0F766E', '#B45309', '#1D4ED8', '#BE185D'];

type Row =
  | { kind: 'member'; id: string; name: string; email: string; role: string; status: 'active' | 'disabled'; lastActive: string }
  | { kind: 'invite'; id: string; name: string; email: string; role: string; status: 'invited'; lastActive: string };

interface TeamViewProps {
  members: StaffMember[];
  invites: PendingInvite[];
  currentUserId: string;
}

export default function TeamView({ members, invites, currentUserId }: TeamViewProps) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [rowToRemove, setRowToRemove] = useState<Row | null>(null);
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<StaffRole>('support');
  const [inviteKey, setInviteKey] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string; link?: string | undefined } | null>(null);

  const rows: Row[] = useMemo(
    () => [
      ...members.map((m): Row => ({
        kind: 'member', id: m.userId, name: m.name, email: m.email, role: m.roles[0] ?? 'support',
        status: m.status === 'disabled' ? 'disabled' : 'active',
        lastActive: m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never signed in',
      })),
      ...invites.map((i): Row => ({
        kind: 'invite', id: i.id, name: i.email, email: i.email, role: i.role, status: 'invited',
        lastActive: `Invite expires ${new Date(i.expiresAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`,
      })),
    ],
    [members, invites],
  );

  const filtered = rows.filter((r) => [r.name, r.email, r.role].some((v) => v.toLowerCase().includes(searchTerm.toLowerCase())));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const run = async (work: () => Promise<{ ok: boolean; error?: { message: string } }>, success?: string) => {
    if (pending) return false;
    setPending(true);
    try {
      const result = await work();
      if (!result.ok) {
        setMessage({ tone: 'error', text: result.error?.message ?? 'Something went wrong.' });
        return false;
      }
      if (success) setMessage({ tone: 'info', text: success });
      router.refresh();
      return true;
    } catch {
      setMessage({ tone: 'error', text: 'The request failed. Please try again.' });
      return false;
    } finally {
      setPending(false);
    }
  };

  const openInvite = () => {
    setInviteKey(crypto.randomUUID()); 
    setMessage(null);
    setIsInviteOpen(true);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const result = await inviteStaffAction({ email: formEmail, role: formRole, idempotencyKey: inviteKey });
      if (!result.ok) {
        setMessage({ tone: 'error', text: result.error.message }); 
        return;
      }
      setIsInviteOpen(false);
      setFormEmail('');
      setMessage({
        tone: 'info',
        text: result.data.devLink ? `Invitation created for ${formEmail}. Email delivery is not connected yet (development):` : `Invitation sent to ${formEmail}.`,
        link: result.data.devLink ?? undefined,
      });
      router.refresh();
    } catch {
      setMessage({ tone: 'error', text: 'The invitation could not be sent. Please try again.' });
    } finally {
      setPending(false);
    }
  };

  const handleConfirmRemoval = async () => {
    if (!rowToRemove) return;
    const ok = rowToRemove.kind === 'invite'
      ? await run(() => revokeInviteAction({ inviteId: rowToRemove.id }), `Invitation for ${rowToRemove.email} revoked.`)
      : await run(() => removeStaffAction({ userId: rowToRemove.id }), `${rowToRemove.name} was removed from the team.`);
    if (ok) setRowToRemove(null);
  };

  return (
    <>
      <PageHeader
        title="Team"
        actions={
          <Button variant="primary" size="md" icon={<UserPlus size={16} />} onClick={openInvite}>
            Invite Member
          </Button>
        }
      />

      {message && (
        <div role={message.tone === 'error' ? 'alert' : 'status'} style={{ padding: 12, borderRadius: 8, fontSize: 13, background: message.tone === 'error' ? 'var(--tuw-bg-error, #FEF4F4)' : 'var(--tuw-bg-subtle, #F5F6F7)', color: 'var(--tuw-text-primary, #262626)' }}>
          {message.text}{' '}
          {message.link && <a href={message.link} className="font-semibold underline break-all">{message.link}</a>}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        <StatCard label="Total staff" value={`${members.length} Members`} subtitle="Admin, support and warehouse roles" trendType="neutral" hoverable />
        <StatCard label="Active accounts" value={String(members.filter((m) => m.status !== 'disabled').length)} trend="Can sign in" trendType="up" hoverable />
        <StatCard label="Pending invites" value={String(invites.length)} subtitle="Awaiting acceptance" trendType="neutral" hoverable />
        <StatCard label="Roles" value="Enforced" trend="Checked on every action" trendType="up" hoverable />
      </div>

      <ContentCard>
        <div className="flex justify-between items-center flex-wrap gap-[16px] mb-[20px]">
          <div className="max-w-[360px] w-full">
            <Input
              placeholder="Search by name, email, or role..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              prefixIcon={<Search size={16} />}
            />
          </div>
        </div>

        <Table label="Team members">
          <TableHeader style={{ borderBottom: '1px solid var(--tuw-border-subtle, #E2E4E6)' }}>
            <TableRow hoverable={false}>
              <TableHead style={{ padding: '12px 16px' }}>Member</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Role scope</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Status</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Last active</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.length === 0 && (
              <TableEmptyRow colSpan={5} filtered={Boolean(searchTerm)} title="No team members yet" description="Invite staff to give them access." filteredTitle="No team members match" />
            )}
            {page.map((row, index) => (
              <TableRow key={`${row.kind}-${row.id}`} hoverable={false} style={{ borderBottom: '1px solid var(--tuw-border-subtle, #E2E4E6)' }}>
                <TableCell style={{ padding: '14px 16px' }}>
                  <div className="flex items-center gap-[12px]">
                    <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: AVATAR_BG[index % AVATAR_BG.length], color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600 }}>
                      {row.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-[14px] font-semibold text-primary">{row.name}{row.id === currentUserId ? ' (you)' : ''}</div>
                      <div className="text-[13px] text-secondary">{row.email}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell style={{ padding: '14px 16px', fontSize: 14, fontWeight: 500 }}>
                  {row.kind === 'member' && row.status === 'active' && row.id !== currentUserId ? (
                    <Select
                      aria-label={`Role for ${row.name}`}
                      value={row.role}
                      onChange={(e) => void run(() => setStaffRoleAction({ userId: row.id, role: e.target.value as StaffRole }), `${row.name} is now ${roleLabel(e.target.value)}. The change applies at their next sign-in.`)}
                      options={ROLE_OPTIONS.map((o) => ({ value: o.value, label: roleLabel(o.value) }))}
                    />
                  ) : (
                    <Badge variant={row.role === 'admin' ? 'success' : row.role === 'support' ? 'info' : 'neutral'}>{roleLabel(row.role)}</Badge>
                  )}
                </TableCell>
                <TableCell style={{ padding: '14px 16px' }}>
                  {row.status === 'active' && <Badge variant="success">Active</Badge>}
                  {row.status === 'invited' && <Badge variant="warning">Invited</Badge>}
                  {row.status === 'disabled' && <Badge variant="neutral">Disabled</Badge>}
                </TableCell>
                <TableCell style={{ padding: '14px 16px', fontSize: 13, color: 'var(--tuw-text-secondary, #5D6772)' }}>{row.lastActive}</TableCell>
                <TableCell style={{ padding: '14px 16px', textAlign: 'right' }}>
                  {row.kind === 'member' && row.status === 'disabled' ? (
                    <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} disabled={pending}
                      onClick={() => void run(() => setStaffStatusAction({ userId: row.id, status: 'active' }), `${row.name} can sign in again.`)}>
                      Restore
                    </Button>
                  ) : row.id !== currentUserId ? (
                    <Button variant="ghost" size="sm" icon={<Trash2 size={14} color="var(--tuw-text-error, #C91818)" />} onClick={() => setRowToRemove(row)}>
                      {row.kind === 'invite' ? 'Revoke' : 'Remove'}
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={filtered.length}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20]}
          onPageSizeChange={(newSize) => { setPageSize(newSize); setCurrentPage(1); }}
        />
      </ContentCard>

      <Drawer
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        title="Invite new staff member"
        subtitle="They get a link to set their name and password"
        width="540px"
        footer={
          <>
            <Button variant="secondary" size="md" type="button" onClick={() => setIsInviteOpen(false)}>Cancel</Button>
            <Button variant="primary" size="md" type="submit" form="team-invite-form" disabled={pending}>
              {pending ? 'Sending…' : 'Send invitation'}
            </Button>
          </>
        }
      >
        <form id="team-invite-form" onSubmit={handleInviteSubmit} className="flex flex-col gap-[14px]">
          {message?.tone === 'error' && <p role="alert" className="m-0 text-[13px] text-error-text">{message.text}</p>}
          <Input label="Staff Work Email" type="email" placeholder="e.g. tariq@theunpluggedwear.com" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} required />
          <Select label="Role Scope" value={formRole} onChange={(e) => setFormRole(e.target.value as StaffRole)} options={ROLE_OPTIONS} />
        </form>
      </Drawer>

      <Modal
        isOpen={Boolean(rowToRemove)}
        onClose={() => setRowToRemove(null)}
        title={rowToRemove?.kind === 'invite' ? 'Revoke invitation' : 'Remove from team'}
        subtitle={rowToRemove?.kind === 'invite' ? 'The invitation link stops working immediately' : 'They lose admin access and are signed out everywhere'}
        footer={
          <div className="flex gap-[10px]">
            <Button variant="secondary" size="md" onClick={() => setRowToRemove(null)}>Cancel</Button>
            <Button variant="danger" size="md" onClick={() => void handleConfirmRemoval()} disabled={pending}>
              {rowToRemove?.kind === 'invite' ? 'Revoke invitation' : 'Remove from team'}
            </Button>
          </div>
        }
      >
        {rowToRemove && (
          <div className="p-[14px] bg-error-bg rounded-[8px] flex gap-[12px]">
            <AlertTriangle size={20} color="var(--tuw-text-error, #C91818)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div className="text-[13px] text-primary leading-[1.5]">
              {rowToRemove.kind === 'invite'
                ? <>Revoke the pending invitation for <strong>{rowToRemove.email}</strong>?</>
                : <>Remove access for <strong>{rowToRemove.name}</strong> ({rowToRemove.email})? They disappear from this list. If they shop on the store, their customer account keeps working; to bring them back, invite them again.</>}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
