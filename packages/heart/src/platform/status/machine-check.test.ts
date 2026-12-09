import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exploreMachine } from '../test/explore.ts';
import {
  ORDER_STATUSES, ORDER_TRANSITIONS,
  ORDER_PAYMENT_STATUSES, ORDER_PAYMENT_TRANSITIONS, canTransitionOrderPayment,
  REFUND_TRANSITIONS,
  RETURN_STATUSES, RETURN_TRANSITIONS,
  paymentStatusForProvider, type OrderPaymentStatus, type ProviderPaymentStatus,
} from './index.ts';

function tableMachine<S extends string>(
  transitions: Record<S, readonly S[]>,
  initial: S,
  statuses: readonly S[],
) {
  return exploreMachine<S>({
    initial,
    declaredStates: statuses,
    terminals: statuses.filter((s) => (transitions[s] ?? []).length === 0),
    rules: [{ name: 'STEP', next: (s) => transitions[s] ?? [] }],
  });
}

test('canonical order machine: no deadlock/livelock; failed+refunded unreachable (F1)', () => {
  const result = tableMachine(ORDER_TRANSITIONS, 'pending', ORDER_STATUSES);
  assert.deepEqual(result.deadlocks, []);
  assert.deepEqual(result.livelocks, []);
  // F1: nothing in the canonical relation leads into 'failed' or 'refunded', and
  // no writer in heart sets orders.status to either (orders insert as 'pending';
  // admin moves go through this relation). They survive in the DB CHECKs and
  // admin UI branches as dead states — removal is a separate migration decision.
  assert.deepEqual(result.unreachable, ['failed', 'refunded']);
});

test('canonical order-payment machine is clean from pending', () => {
  const result = tableMachine(ORDER_PAYMENT_TRANSITIONS, 'pending', ORDER_PAYMENT_STATUSES);
  assert.equal(result.ok, true, JSON.stringify(result));
});

test('canonical refund machine is clean from processing', () => {
  const declared = Object.keys(REFUND_TRANSITIONS);
  const result = tableMachine(REFUND_TRANSITIONS, 'processing', declared);
  assert.equal(result.ok, true, JSON.stringify(result));
});

test('canonical return machine is clean from requested', () => {
  const result = tableMachine(RETURN_TRANSITIONS, 'requested', RETURN_STATUSES);
  assert.equal(result.ok, true, JSON.stringify(result));
});

test('provider payment mapping, guarded by the canonical relation, never un-pays an order (F2)', () => {
  type Pair = { pay: OrderPaymentStatus; everPaid: boolean };
  const events: ProviderPaymentStatus[] = ['pending', 'authorized', 'captured', 'failed', 'refunded'];
  const rules = events.map((p) => ({
    name: `PROVIDER_${p.toUpperCase()}`,
    next: (s: Pair): Pair[] => {
      const to = paymentStatusForProvider(p);
      if (to === s.pay || !canTransitionOrderPayment(s.pay, to)) return [];
      return [{ pay: to, everPaid: s.everPaid || to === 'paid' }];
    },
  }));
  const result = exploreMachine<Pair>({
    initial: { pay: 'pending', everPaid: false },
    declaredStates: [
      { pay: 'pending', everPaid: false }, { pay: 'paid', everPaid: true },
      { pay: 'failed', everPaid: false }, { pay: 'refunded', everPaid: true }, { pay: 'refunded', everPaid: false },
    ],
    terminals: (s) => s.pay === 'failed' || s.pay === 'refunded',
    rules,
    invariants: [{ name: 'never-unpaid-after-paid', check: (s) => !(s.everPaid && (s.pay === 'failed' || s.pay === 'pending')) }],
  });
  assert.equal(result.ok, true, JSON.stringify(result));
});

test('order x payment composition is uncoupled in the canonical tables alone (F2)', () => {
  type Pair = { order: (typeof ORDER_STATUSES)[number]; pay: OrderPaymentStatus };
  const result = exploreMachine<Pair>({
    initial: { order: 'pending', pay: 'pending' },
    rules: [
      { name: 'ORDER_STEP', next: (s) => ORDER_TRANSITIONS[s.order].map((o) => ({ ...s, order: o })) },
      { name: 'PAY_STEP', next: (s) => ORDER_PAYMENT_TRANSITIONS[s.pay].map((p) => ({ ...s, pay: p })) },
    ],
  });
  const has = (order: Pair['order'], pay: OrderPaymentStatus) =>
    result.reachable.some((s) => s.order === order && s.pay === pay);
  // The canonical tables alone permit incoherent pairs; coherence in production
  // comes from service-level coupling (cancel refunds, confirmation guards),
  // not from the relations. Pinned here so a future coupling change is visible.
  assert.equal(has('delivered', 'refunded'), true);
  assert.equal(has('cancelled', 'paid'), true);
  assert.equal(has('pending', 'paid'), true);
});
