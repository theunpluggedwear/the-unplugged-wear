import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exploreMachine } from '../test/explore.ts';

const initial = { status: 'none', leaseLive: false, owner: null, hash: null, completedBy: null };

function claim(actor, hash) {
  return (s) => {
    if (s.status === 'none') return [{ status: 'in_progress', leaseLive: true, owner: actor, hash, completedBy: null }];
    if (s.hash !== hash) return [];
    if (s.status === 'completed') return [];
    if (s.status === 'in_progress' && s.leaseLive) return [];
    return [{ ...s, status: 'in_progress', leaseLive: true, owner: actor, completedBy: null }];
  };
}

function settle(actor, to) {
  return (s) =>
    s.status === 'in_progress' && s.leaseLive && s.owner === actor
      ? [{ ...s, status: to, leaseLive: false, completedBy: to === 'completed' ? actor : null }]
      : [];
}

const rules = [
  { name: 'CLAIM_A_H1', next: claim('A', 'h1') },
  { name: 'CLAIM_A_H2', next: claim('A', 'h2') },
  { name: 'CLAIM_B_H1', next: claim('B', 'h1') },
  { name: 'CLAIM_B_H2', next: claim('B', 'h2') },
  { name: 'COMPLETE_A', next: settle('A', 'completed') },
  { name: 'COMPLETE_B', next: settle('B', 'completed') },
  { name: 'FAIL5_A', next: settle('A', 'failed') },
  { name: 'FAIL5_B', next: settle('B', 'failed') },
  { name: 'EXPIRE', next: (s) => (s.status === 'in_progress' && s.leaseLive ? [{ ...s, leaseLive: false }] : []) },
];

test('idempotency claim machine: completed is absorbing, only the live owner can settle', () => {
  const result = exploreMachine({
    initial,
    terminals: (s) => s.status === 'completed',
    rules,
    invariants: [
      { name: 'completed-only-by-owner', check: (s) => s.status !== 'completed' || s.completedBy === s.owner },
      { name: 'no-live-lease-when-settled', check: (s) => !((s.status === 'completed' || s.status === 'failed') && s.leaseLive) },
      { name: 'taken-over-key-keeps-hash', check: (s) => s.hash !== null || s.status === 'none' },
    ],
  });
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.deadlocks, []);
  assert.deepEqual(result.livelocks, []);
  const statuses = new Set(result.reachable.map((s) => s.status));
  assert.deepEqual([...statuses].sort(), ['completed', 'failed', 'in_progress', 'none']);
  const completedBy = new Set(result.reachable.map((s) => s.completedBy));
  assert.equal(completedBy.has('A'), true);
  assert.equal(completedBy.has('B'), true);
});
