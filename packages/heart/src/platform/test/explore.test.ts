import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exploreMachine } from './explore.ts';

test('reports declared states that are never reached', () => {
  const result = exploreMachine<string>({
    initial: 'a',
    declaredStates: ['a', 'b', 'c'],
    terminals: ['b'],
    rules: [{ name: 'AB', next: (s) => (s === 'a' ? ['b'] : []) }],
  });
  assert.deepEqual(result.unreachable, ['c']);
  assert.equal(result.ok, false);
});

test('reports a non-terminal deadlock with its trace', () => {
  const result = exploreMachine<string>({
    initial: 'a',
    declaredStates: ['a', 'b'],
    rules: [{ name: 'AB', next: (s) => (s === 'a' ? ['b'] : []) }],
  });
  assert.deepEqual(result.deadlocks.map((d) => d.state), ['b']);
  assert.deepEqual(result.deadlocks[0]!.trace, ['AB']);
  assert.deepEqual(result.livelocks, []);
});

test('reports a trapped cycle as a livelock, not a deadlock', () => {
  const step: Record<string, string> = { a: 'b', b: 'a' };
  const result = exploreMachine<string>({
    initial: 'a',
    declaredStates: ['a', 'b'],
    rules: [{ name: 'STEP', next: (s) => (step[s] ? [step[s]!] : []) }],
  });
  assert.deepEqual(result.deadlocks, []);
  assert.equal(result.livelocks.length, 1);
  assert.deepEqual([...result.livelocks[0]!.states].sort(), ['a', 'b']);
});

test('interleaves two actors and finds the race invariant trace', () => {
  const inc = (who: string) => ({ name: who, next: (s: { n: number }) => (s.n < 3 ? [{ n: s.n + 1 }] : []) });
  const result = exploreMachine<{ n: number }>({
    initial: { n: 0 },
    rules: [inc('INC_A'), inc('INC_B')],
    invariants: [{ name: 'at-most-one', check: (s) => s.n <= 1 }],
  });
  assert.equal(result.violations.length, 1);
  assert.equal(result.violations[0]!.trace.length, 2);
});

test('accepts a clean machine with a declared terminal', () => {
  const result = exploreMachine<string>({
    initial: 'a',
    declaredStates: ['a', 'b'],
    terminals: (s) => s === 'b',
    rules: [{ name: 'AB', next: (s) => (s === 'a' ? ['b'] : []) }],
  });
  assert.equal(result.ok, true);
  assert.equal(result.exhaustive, true);
  assert.deepEqual([...result.reachable].sort(), ['a', 'b']);
});
