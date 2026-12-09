import { test } from 'node:test';
import assert from 'node:assert/strict';

export function explore(initial, rules, invariant, limit = 20000) {
  const key = (s) => JSON.stringify(s);
  const queue = [[initial, []]];
  const seen = new Set([key(initial)]);
  let explored = 0;
  while (queue.length && explored++ < limit) {
    const [state, path] = queue.shift();
    if (!invariant(state)) return { ok: false, state, trace: path, explored };
    for (const rule of rules) {
      for (const next of rule.next(state)) {
        const k = key(next);
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push([next, path.concat(rule.name)]);
      }
    }
  }
  return { ok: true, explored, exhaustive: queue.length === 0 };
}

export function exploreMachine({ initial, rules, declaredStates = [], terminals = [], invariants = [], maxStates = 20000 }) {
  const key = (s) => JSON.stringify(s);
  const isTerminal = typeof terminals === 'function'
    ? terminals
    : (s) => terminals.some((t) => key(t) === key(s));
  const nodes = new Map();
  const queue = [];
  const add = (state, trace) => {
    const k = key(state);
    if (!nodes.has(k)) {
      nodes.set(k, { state, trace, succ: [] });
      queue.push(k);
    }
    return k;
  };
  add(initial, []);
  const violations = [];
  const violated = new Set();
  let capped = false;
  while (queue.length) {
    if (nodes.size > maxStates) { capped = true; break; }
    const node = nodes.get(queue.shift());
    for (const inv of invariants) {
      if (!violated.has(inv.name) && !inv.check(node.state)) {
        violated.add(inv.name);
        violations.push({ name: inv.name, state: node.state, trace: node.trace });
      }
    }
    for (const rule of rules) {
      for (const next of rule.next(node.state)) {
        const nk = add(next, [...node.trace, rule.name]);
        if (!node.succ.includes(nk)) node.succ.push(nk);
      }
    }
  }

  const kOf = (s) => key(s);
  const unreachable = declaredStates.filter((s) => !nodes.has(kOf(s)));
  const deadlocks = [];
  for (const [k, node] of nodes) {
    const effective = node.succ.filter((nk) => nk !== k);
    if (effective.length === 0 && !isTerminal(node.state)) {
      deadlocks.push({ state: node.state, trace: node.trace });
    }
  }

  const index = new Map([...nodes.keys()].map((k, i) => [k, i]));
  const keys = [...nodes.keys()];
  const succIdx = keys.map((k) => nodes.get(k).succ.map((nk) => index.get(nk)));
  const visited = new Array(keys.length).fill(false);
  const order = [];
  for (let start = 0; start < keys.length; start++) {
    if (visited[start]) continue;
    const stack = [[start, 0]];
    visited[start] = true;
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [v, childIdx] = top;
      if (childIdx < succIdx[v].length) {
        top[1] += 1;
        const w = succIdx[v][childIdx];
        if (!visited[w]) { visited[w] = true; stack.push([w, 0]); }
      } else {
        order.push(v);
        stack.pop();
      }
    }
  }
  const reverse = keys.map(() => []);
  keys.forEach((k, v) => { for (const w of succIdx[v]) reverse[w].push(v); });
  const compOf = new Array(keys.length).fill(-1);
  const comps = [];
  for (let i = order.length - 1; i >= 0; i--) {
    const root = order[i];
    if (compOf[root] !== -1) continue;
    const comp = [];
    const stack = [root];
    compOf[root] = comps.length;
    while (stack.length) {
      const v = stack.pop();
      comp.push(v);
      for (const w of reverse[v]) {
        if (compOf[w] === -1) { compOf[w] = comps.length; stack.push(w); }
      }
    }
    comps.push(comp);
  }
  const livelocks = [];
  comps.forEach((comp, ci) => {
    const isBottom = comp.every((v) => succIdx[v].every((w) => compOf[w] === ci));
    if (!isBottom) return;
    if (comp.some((v) => isTerminal(nodes.get(keys[v]).state))) return;
    const trapped = comp.length > 1 || succIdx[comp[0]].includes(comp[0]);
    if (!trapped) return;
    livelocks.push({
      states: comp.map((v) => nodes.get(keys[v]).state),
      trace: nodes.get(keys[comp[0]]).trace,
    });
  });

  return {
    ok: violations.length === 0 && unreachable.length === 0 && deadlocks.length === 0 && livelocks.length === 0 && !capped,
    violations,
    unreachable,
    deadlocks,
    livelocks,
    explored: nodes.size,
    exhaustive: !capped,
    reachable: [...nodes.values()].map((n) => n.state),
  };
}

test('explorer finds a counterexample trace', () => {
  const rules = [
    { name: 'SCHEDULE', next: (s) => (s.phase === 'hidden' ? [{ phase: 'scheduled', timer: true }] : []) },
    { name: 'POINTER_LEAVE', next: (s) => (s.phase === 'scheduled' ? [{ ...s, left: true }] : []) },
    { name: 'TIMER_FIRE', next: (s) => (s.phase === 'scheduled' ? [{ phase: 'visible', reason: 'hover', left: !!s.left }] : []) },
  ];
  const result = explore({ phase: 'hidden' }, rules, (s) => !(s.left && s.phase === 'visible'));
  assert.equal(result.ok, false);
  assert.deepEqual(result.trace, ['SCHEDULE', 'POINTER_LEAVE', 'TIMER_FIRE']);
});

test('explorer proves a property when no violating state is reachable', () => {
  const rules = [
    { name: 'OPEN', next: (s) => (s === 'closed' ? ['open'] : []) },
    { name: 'CLOSE', next: (s) => (s === 'open' ? ['closed'] : []) },
  ];
  const result = explore('closed', rules, (s) => s === 'closed' || s === 'open');
  assert.equal(result.ok, true);
  assert.equal(result.exhaustive, true);
});

test('exploreMachine reports declared states that are never reached', () => {
  const result = exploreMachine({
    initial: 'a',
    declaredStates: ['a', 'b', 'c'],
    terminals: ['b'],
    rules: [{ name: 'AB', next: (s) => (s === 'a' ? ['b'] : []) }],
  });
  assert.deepEqual(result.unreachable, ['c']);
  assert.equal(result.ok, false);
});

test('exploreMachine reports a non-terminal deadlock with its trace', () => {
  const result = exploreMachine({
    initial: 'a',
    declaredStates: ['a', 'b'],
    rules: [{ name: 'AB', next: (s) => (s === 'a' ? ['b'] : []) }],
  });
  assert.deepEqual(result.deadlocks.map((d) => d.state), ['b']);
  assert.deepEqual(result.deadlocks[0].trace, ['AB']);
  assert.deepEqual(result.livelocks, []);
});

test('exploreMachine reports a trapped cycle as a livelock, not a deadlock', () => {
  const step = { a: 'b', b: 'a' };
  const result = exploreMachine({
    initial: 'a',
    declaredStates: ['a', 'b'],
    rules: [{ name: 'STEP', next: (s) => (step[s] ? [step[s]] : []) }],
  });
  assert.deepEqual(result.deadlocks, []);
  assert.equal(result.livelocks.length, 1);
  assert.deepEqual(result.livelocks[0].states.sort(), ['a', 'b']);
});

test('exploreMachine interleaves two actors and finds the race invariant trace', () => {
  const inc = (who) => ({ name: who, next: (s) => (s.n < 3 ? [{ n: s.n + 1 }] : []) });
  const result = exploreMachine({
    initial: { n: 0 },
    rules: [inc('INC_A'), inc('INC_B')],
    invariants: [{ name: 'at-most-one', check: (s) => s.n <= 1 }],
  });
  assert.equal(result.violations.length, 1);
  assert.equal(result.violations[0].name, 'at-most-one');
  assert.equal(result.violations[0].trace.length, 2);
});

test('exploreMachine accepts a clean machine with a declared terminal', () => {
  const result = exploreMachine({
    initial: 'a',
    declaredStates: ['a', 'b'],
    terminals: (s) => s === 'b',
    rules: [{ name: 'AB', next: (s) => (s === 'a' ? ['b'] : []) }],
  });
  assert.equal(result.ok, true);
  assert.equal(result.exhaustive, true);
  assert.deepEqual(result.reachable.sort(), ['a', 'b']);
});
