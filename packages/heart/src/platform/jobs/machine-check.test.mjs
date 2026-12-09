import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exploreMachine } from '../test/explore.ts';

const claim = (mine) => (rows) => {
  const i = rows.indexOf('P');
  return i === -1 ? [] : [rows.slice(0, i) + mine + rows.slice(i + 1)];
};

const settle = (mine, to) => (rows) => {
  const i = rows.indexOf(mine);
  return i === -1 ? [] : [rows.slice(0, i) + to + rows.slice(i + 1)];
};

const rules = [
  { name: 'CLAIM_A', next: claim('A') },
  { name: 'CLAIM_B', next: claim('B') },
  { name: 'DONE_A', next: settle('A', 'D') },
  { name: 'DONE_B', next: settle('B', 'D') },
  { name: 'FAIL_A', next: settle('A', 'F') },
  { name: 'FAIL_B', next: settle('B', 'F') },
];

test('two claim runners: every row settles exactly once, no traps', () => {
  const result = exploreMachine({
    initial: 'PP',
    declaredStates: ['PP', 'DD', 'FF', 'DF', 'FD'],
    terminals: (rows) => [...rows].every((r) => r === 'D' || r === 'F'),
    rules,
    invariants: [
      { name: 'rows-stay-in-alphabet', check: (rows) => /^[PABDF]{2}$/.test(rows) },
    ],
  });
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadlocks, []);
  assert.deepEqual(result.livelocks, []);
});
