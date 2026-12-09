import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { exploreMachine } from './state-machine-explorer.test.mjs';
import { placementReducer, initialPlacement } from '../src/storefront/lib/checkout-machine.ts';
import { personalizationReducer, initialPersonalizationState } from '../src/storefront/plugins/personalization/personalization-machine.ts';
import { purchaseReducer } from '../src/storefront/lib/purchase-machine.ts';
import { navMenuReducer, initialNavMenu } from '../src/storefront/lib/nav-menu-machine.ts';
import { asyncReducer, initialAsync } from '../src/storefront/lib/async-state.ts';

const placementRules = [
  { name: 'START', next: (s) => [placementReducer(s, { type: 'START' })] },
  { name: 'GATEWAY', next: (s) => [placementReducer(s, { type: 'GATEWAY', orderNumber: 'T-1', receipt: 'r' })] },
  { name: 'RETRYABLE', next: (s) => [placementReducer(s, { type: 'RETRYABLE', message: 'retry' })] },
  { name: 'FAIL', next: (s) => [placementReducer(s, { type: 'FAIL', message: 'fail' })] },
  { name: 'PLACED', next: (s) => [placementReducer(s, { type: 'PLACED' })] },
  { name: 'RESET', next: (s) => [placementReducer(s, { type: 'RESET' })] },
];

describe('machine-check: checkout placement', () => {
  test('every kind reachable, placed absorbing, no deadlock or trapped cycle', () => {
    const result = exploreMachine({
      initial: initialPlacement,
      declaredStates: [
        { kind: 'idle' },
        { kind: 'creating' },
        { kind: 'awaiting_gateway', orderNumber: 'T-1', receipt: 'r' },
        { kind: 'retryable', message: 'retry' },
        { kind: 'failed', message: 'fail' },
        { kind: 'placed' },
      ],
      terminals: (s) => s.kind === 'placed',
      rules: placementRules,
    });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.exhaustive, true);
  });

  test('double START interleaving cannot create twice (second START is inert)', () => {
    const result = exploreMachine({
      initial: initialPlacement,
      terminals: (s) => s.kind === 'placed',
      rules: placementRules.slice(0, 1),
      invariants: [{ name: 'never-placed-without-gateway-or-direct', check: (s) => s.kind !== 'placed' }],
    });
    assert.equal(result.violations.length, 0);
    assert.deepEqual(result.reachable.map((s) => s.kind), ['idle', 'creating']);
  });
});

describe('machine-check: personalization preview', () => {
  const rules = [
    { name: 'ENABLE', next: (s) => [personalizationReducer(s, { type: 'ENABLE' })] },
    { name: 'SET_MONOGRAM', next: (s) => [personalizationReducer(s, { type: 'SET_MONOGRAM', value: 'A' })] },
    { name: 'SET_PLACEMENT', next: (s) => [personalizationReducer(s, { type: 'SET_PLACEMENT', value: 'F' })] },
    { name: 'INVALID', next: (s) => [personalizationReducer(s, { type: 'INVALID', message: 'bad' })] },
    { name: 'RENDER', next: (s) => [personalizationReducer(s, { type: 'RENDER', previewUrl: '/p' })] },
    { name: 'ADD', next: (s) => [personalizationReducer(s, { type: 'ADD' })] },
    { name: 'APPROVED', next: (s) => [personalizationReducer(s, { type: 'APPROVED', lineId: 'L1' })] },
    { name: 'FAIL', next: (s) => [personalizationReducer(s, { type: 'FAIL', message: 'x' })] },
    { name: 'RESET', next: (s) => [personalizationReducer(s, { type: 'RESET' })] },
  ];

  test('all six kinds reachable, none deadlocked or trapped', () => {
    const result = exploreMachine({
      initial: initialPersonalizationState,
      terminals: (s) => s.kind === 'inactive',
      rules,
      invariants: [
        { name: 'preview-carries-url', check: (s) => !['previewing', 'adding', 'error'].includes(s.kind) || Boolean(s.previewUrl) },
        { name: 'approved-carries-line', check: (s) => s.kind !== 'approved' || Boolean(s.lineId) },
      ],
    });
    assert.deepEqual(result.deadlocks, []);
    assert.deepEqual(result.livelocks, []);
    assert.deepEqual(result.violations, []);
    const kinds = new Set(result.reachable.map((s) => s.kind));
    assert.deepEqual([...kinds].sort(), ['adding', 'approved', 'editing', 'error', 'inactive', 'previewing']);
  });
});

describe('machine-check: purchase feedback', () => {
  test('all kinds reachable incl. both error messages, no deadlock', () => {
    const rules = [
      { name: 'ADD', next: (s) => [purchaseReducer(s, { type: 'ADD' })] },
      { name: 'BUY', next: (s) => [purchaseReducer(s, { type: 'BUY' })] },
      { name: 'FAIL', next: (s) => [purchaseReducer(s, { type: 'FAIL', message: 'x' })] },
      { name: 'RESET', next: (s) => [purchaseReducer(s, { type: 'RESET' })] },
    ];
    const result = exploreMachine({
      initial: { kind: 'idle' },
      declaredStates: [
        { kind: 'idle' }, { kind: 'added' }, { kind: 'buying' },
        { kind: 'error', message: 'x' },
        { kind: 'error', message: 'Your bag could not be updated. Please try again.' },
      ],
      terminals: (s) => s.kind === 'idle',
      rules,
    });
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

describe('machine-check: nav menu (storefront)', () => {
  test('representatives reachable, no deadlock/livelock, suppression never permanent', () => {
    const ev = (type, extra = {}) => ({ name: type, next: (s) => [navMenuReducer(s, { type, ...extra })] });
    const result = exploreMachine({
      initial: initialNavMenu,
      declaredStates: [
        { kind: 'closed', suppressed: null },
        { kind: 'closed', suppressed: 'Shop' },
        { kind: 'open', key: 'Shop', source: 'hover', pendingClose: false, suppressed: null },
        { kind: 'open', key: 'Shop', source: 'hover', pendingClose: true, suppressed: null },
        { kind: 'open', key: 'Shop', source: 'click', pendingClose: false, suppressed: null },
        { kind: 'closing', key: 'Shop' },
      ],
      terminals: (s) => s.kind === 'closed',
      rules: [
        { name: 'ENTER_GROUP', next: (s) => ['Shop', 'Men'].map((k) => navMenuReducer(s, { type: 'ENTER_GROUP', key: k })) },
        { name: 'CLICK_TRIGGER', next: (s) => ['Shop', 'Men'].map((k) => navMenuReducer(s, { type: 'CLICK_TRIGGER', key: k })) },
        ev('POINTER_LEAVE'), ev('CANCEL_CLOSE'), ev('CLOSE_REQUEST'), ev('FINALIZE'),
        ev('ESCAPE'), ev('NAVIGATE'), ev('RESET_SUPPRESSION'),
      ],
      invariants: [{ name: 'no-permanent-suppression', check: (s) => s.suppressed !== 'all' }],
    });
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

describe('machine-check: generic async request state', () => {
  test('total transition function: all kinds reachable, strongly connected via idle', () => {
    const rules = [
      { name: 'START', next: (s) => [asyncReducer(s, { type: 'START' })] },
      { name: 'SUCCESS', next: (s) => [asyncReducer(s, { type: 'SUCCESS', data: 'd' })] },
      { name: 'FAIL', next: (s) => [asyncReducer(s, { type: 'FAIL', message: 'e' })] },
      { name: 'RESET', next: (s) => [asyncReducer(s, { type: 'RESET' })] },
    ];
    const result = exploreMachine({
      initial: initialAsync,
      declaredStates: [
        { kind: 'idle' }, { kind: 'loading' },
        { kind: 'success', data: 'd' }, { kind: 'error', message: 'e' },
      ],
      terminals: (s) => s.kind === 'idle',
      rules,
    });
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});
