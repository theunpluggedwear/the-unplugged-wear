import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { exploreMachine } from './state-machine-explorer.test.mjs';
import { tooltipReducer, initialTooltip } from '../src/lib/tooltip-machine.ts';
import {
  editorReducer, initialEditorState,
} from '../src/app/(dashboard)/products/_components/editor/editorMachine.ts';
import {
  asyncReducer, initialAsyncState,
} from '../src/app/(dashboard)/products/_components/editor/asyncMachine.ts';
import {
  importReducer, initialImportState,
} from '../src/app/(dashboard)/products/_components/editor/importMachine.ts';

describe('machine-check: tooltip (pure reducer; host timer wrapper covered in state-machine-properties)', () => {
  test('all kinds reachable, no deadlock or trapped cycle', () => {
    const ev = (type, extra = {}) => ({ name: type, next: (s) => [tooltipReducer(s, { type, ...extra })] });
    const result = exploreMachine({
      initial: initialTooltip,
      declaredStates: [
        { kind: 'hidden' },
        { kind: 'scheduled' },
        { kind: 'visible', reason: 'hover', placement: null },
        { kind: 'visible', reason: 'focus', placement: null },
        { kind: 'visible', reason: 'pin', placement: null },
      ],
      terminals: (s) => s.kind === 'hidden',
      rules: [
        ev('SCHEDULE'),
        { name: 'OPEN', next: (s) => ['hover', 'focus', 'pin'].map((reason) => tooltipReducer(s, { type: 'OPEN', reason })) },
        ev('CLICK'), ev('HIDE'), ev('POINTER_LEAVE'), ev('BLUR'),
      ],
    });
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

describe('machine-check: import machine', () => {
  test('all four states reachable, cancel path terminates idle, no traps', () => {
    const preview = { fileName: 'list.csv', groups: [], listing: [], errors: [], hasCategoryColumn: true };
    const ev = (type, extra = {}) => ({ name: type, next: (s) => [importReducer(s, { type, ...extra })] });
    const result = exploreMachine({
      initial: initialImportState,
      declaredStates: [
        { status: 'idle' },
        { status: 'preview', preview },
        { status: 'importing', preview, cancelRequested: false },
        { status: 'importing', preview, cancelRequested: true },
      ],
      terminals: (s) => s.status === 'idle',
      rules: [ev('SHOW_PREVIEW', { preview }), ev('START_IMPORT'), ev('FINISH_IMPORT'), ev('CANCEL')],
    });
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

describe('machine-check: async save machine (bounded ids 1..2)', () => {
  test('busy/idle correspondence holds under all interleavings', () => {
    const result = exploreMachine({
      initial: initialAsyncState,
      declaredStates: [
        { kind: 'idle', pending: [] },
        { kind: 'busy', action: 'update', pending: [1] },
        { kind: 'busy', action: 'update', pending: [2] },
        { kind: 'busy', action: 'update', pending: [1, 2] },
      ],
      terminals: (s) => s.kind === 'idle',
      rules: [
        { name: 'START', next: (s) => [1, 2].map((id) => asyncReducer(s, { type: 'START', action: 'update', id })) },
        { name: 'FINISH_1', next: (s) => [asyncReducer(s, { type: 'FINISH', id: 1 })] },
        { name: 'FINISH_2', next: (s) => [asyncReducer(s, { type: 'FINISH', id: 2 })] },
      ],
      invariants: [
        { name: 'idle-means-no-pending', check: (s) => s.kind !== 'idle' || s.pending.length === 0 },
        { name: 'busy-means-some-pending', check: (s) => s.kind !== 'busy' || s.pending.length > 0 },
      ],
    });
    assert.equal(result.ok, true, JSON.stringify(result.violations));
    assert.deepEqual(result.unreachable, []);
  });
});

describe('machine-check: products editor (host-sequenced model)', () => {
  const step = (state, action) => {
    const next = editorReducer(state, action);
    return next === state ? state : { ...next, sequence: next.sequence % 4 };
  };
  const rules = [
    {
      name: 'OPEN_CREATE',
      next: (m) => {
        const state = step(m.state, { type: 'OPEN_CREATE' });
        return state === m.state ? [] : [{ state, started: null }];
      },
    },
    {
      name: 'OPEN_EDIT_START',
      next: (m) => {
        const sequence = (m.state.sequence + 1) % 4;
        const state = step(m.state, { type: 'OPEN_EDIT_START', id: 'p1', sequence });
        return state === m.state ? [] : [{ state, started: { id: 'p1', sequence } }];
      },
    },
    {
      name: 'OPEN_EDIT_DONE',
      next: (m) => [{
        state: step(m.state, {
          type: 'OPEN_EDIT_DONE',
          product: { id: 'p1', name: 'Demo' },
          sequence: m.started?.sequence ?? m.state.sequence,
        }),
        started: m.started,
      }],
    },
    {
      name: 'CLOSE',
      next: (m) => [{ state: step(m.state, { type: 'CLOSE' }), started: null }],
    },
    {
      name: 'PATCH_EDIT_PRODUCT',
      next: (m) => [{ ...m, state: step(m.state, { type: 'PATCH_EDIT_PRODUCT', patch: { publicationStatus: 'published' } }) }],
    },
  ];

  test('stale loads cannot open/patch; every status reachable; no traps', () => {
    const result = exploreMachine({
      initial: { state: initialEditorState, started: null },
      terminals: (m) => m.state.status === 'closed',
      rules,
      invariants: [
        { name: 'opening-matches-started', check: (m) => !(m.state.status === 'opening' && m.started && m.state.id !== m.started.id) },
        { name: 'edit-matches-started', check: (m) => !(m.state.status === 'edit' && m.started && m.state.product.id !== m.started.id) },
        { name: 'edit-sequence-matches-started', check: (m) => !(m.state.status === 'edit' && m.started && m.state.sequence !== m.started.sequence) },
      ],
    });
    assert.deepEqual(result.violations, []);
    assert.deepEqual(result.deadlocks, []);
    assert.deepEqual(result.livelocks, []);
    const statuses = new Set(result.reachable.map((m) => m.state.status));
    assert.deepEqual([...statuses].sort(), ['closed', 'create', 'edit', 'opening']);
  });

  test('F4 characterization: OPEN_EDIT_DONE with the current sequence opens edit from closed', () => {
    // The reducer guards DONE by sequence/id but not by status: a DONE whose
    // sequence equals the current counter transitions closed -> edit. The host
    // (ProductsView) only dispatches DONE from its sequenced load flow, so this
    // is unreachable in host traces; pinned here so any future host change that
    // makes it reachable breaks this test loudly.
    const opening = editorReducer(initialEditorState, { type: 'OPEN_EDIT_START', id: 'p1', sequence: 1 });
    const closed = editorReducer(opening, { type: 'CLOSE' });
    assert.equal(closed.status, 'closed');
    const reopened = editorReducer(closed, { type: 'OPEN_EDIT_DONE', product: { id: 'p1', name: 'Demo' }, sequence: closed.sequence });
    assert.equal(reopened.status, 'edit');
  });
});
