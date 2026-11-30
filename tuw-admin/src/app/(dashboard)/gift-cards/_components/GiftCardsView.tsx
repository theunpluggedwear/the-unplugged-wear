'use client';

import { useState } from 'react';
import { Check, Copy, Gift } from 'lucide-react';
import { issueGiftCardAction } from '@/server/gift-card-actions';
import { Badge, Button, ContentCard, Input, PageHeader, Table, TableBody, TableCell, TableEmptyRow, TableHead, TableHeader, TableRow } from '@/components/ui';
import { formatINR } from '@/lib/format';

type Row = {
  id: string;
  codeLast4: string;
  initialValue: number;
  balance: number;
  status: string;
  expiresAt: string | null;
  recipientEmail: string | null;
  createdAt: string;
};

const STATUS_TONE: Record<string, 'success' | 'neutral' | 'warning' | 'danger'> = { active: 'success', redeemed: 'neutral', expired: 'warning', disabled: 'danger', void: 'danger' };
const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function GiftCardsView({ initial, perms }: { initial: { rows: Row[]; total: number }; perms: string[] }) {
  const [rows, setRows] = useState(initial.rows);
  const [amount, setAmount] = useState('1000');
  const [recipient, setRecipient] = useState('');
  const [issued, setIssued] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canIssue = perms.includes('giftcard.manage');

  async function issue(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const rupees = Number(amount);
    if (!Number.isFinite(rupees) || rupees < 1) {
      setError('Enter an amount of at least ₹1.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await issueGiftCardAction({ amountPaise: Math.round(rupees * 100), recipientEmail: recipient.trim() || undefined });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setIssued(res.data.code);
      setCopied(false);
      setRows((r) => [{ id: res.data.id, codeLast4: res.data.last4, initialValue: res.data.amountPaise, balance: res.data.amountPaise, status: 'active', expiresAt: res.data.expiresAt, recipientEmail: recipient.trim() || null, createdAt: new Date().toISOString() }, ...r]);
      setRecipient('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Gift cards" subtitle="Issue store credit and see the balance left on each card." />

      {canIssue && (
        <ContentCard>
          <form onSubmit={issue} noValidate style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, alignItems: 'end' }}>
            <Input label="Amount (₹)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={error ?? undefined} />
            <Input label="Recipient email (optional)" type="email" placeholder="name@example.com" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            <Button type="submit" variant="primary" size="md" icon={<Gift size={16} />} disabled={busy}>{busy ? 'Issuing…' : 'Issue gift card'}</Button>
          </form>
          {issued && (
            <div role="status" className="mt-[16px] py-[12px] px-[14px] rounded-[10px] bg-success-bg text-success-text flex items-center justify-between gap-[12px] flex-wrap text-[13px]">
              <span>
                Card issued. Copy the code now — it is shown only once:{' '}
                <strong style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14 }}>{issued}</strong>
              </span>
              <Button variant="secondary" size="sm" icon={copied ? <Check size={14} /> : <Copy size={14} />} onClick={() => void navigator.clipboard?.writeText(issued).then(() => setCopied(true))}>
                {copied ? 'Copied' : 'Copy code'}
              </Button>
            </div>
          )}
        </ContentCard>
      )}

      <ContentCard>
        <Table label="Gift cards">
          <TableHeader>
            <TableRow hoverable={false}>
              <TableHead>Card</TableHead>
              <TableHead>Issued</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Recipient</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableEmptyRow colSpan={7} icon={<Gift size={22} />} title="No gift cards yet" description="Cards you issue here, and cards customers buy, appear in this list." />
            ) : rows.map((r) => (
              <TableRow key={r.id} hoverable={false}>
                <TableCell style={{ fontFamily: 'ui-monospace, monospace' }}>•••• {r.codeLast4}</TableCell>
                <TableCell>{date(r.createdAt)}</TableCell>
                <TableCell className="tuw-tabular-nums">{formatINR(r.initialValue)}</TableCell>
                <TableCell className="tuw-tabular-nums" style={{ fontWeight: 600 }}>{formatINR(r.balance)}</TableCell>
                <TableCell><Badge variant={STATUS_TONE[r.status] ?? 'neutral'}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</Badge></TableCell>
                <TableCell>{r.expiresAt ? date(r.expiresAt) : 'Never'}</TableCell>
                <TableCell>{r.recipientEmail ?? '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ContentCard>
    </>
  );
}
