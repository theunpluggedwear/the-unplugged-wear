export interface MachineRule<S> {
  name: string;
  next: (state: S) => readonly S[];
}

export interface MachineInvariant<S> {
  name: string;
  check: (state: S) => boolean;
}

export interface MachineViolation<S> {
  name: string;
  state: S;
  trace: string[];
}

export interface MachineDeadlock<S> {
  state: S;
  trace: string[];
}

export interface MachineLivelock<S> {
  states: S[];
  trace: string[];
}

export interface MachineResult<S> {
  ok: boolean;
  violations: MachineViolation<S>[];
  unreachable: S[];
  deadlocks: MachineDeadlock<S>[];
  livelocks: MachineLivelock<S>[];
  explored: number;
  exhaustive: boolean;
  reachable: S[];
}

export interface ExploreMachineOptions<S> {
  initial: S;
  rules: readonly MachineRule<S>[];
  declaredStates?: readonly S[];
  terminals?: readonly S[] | ((state: S) => boolean);
  invariants?: readonly MachineInvariant<S>[];
  maxStates?: number;
}

interface GraphNode<S> {
  state: S;
  trace: string[];
  succ: string[];
}

interface Graph<S> {
  nodes: Map<string, GraphNode<S>>;
  violations: MachineViolation<S>[];
  capped: boolean;
}

const stateKey = <S>(s: S): string => JSON.stringify(s);

function collectViolations<S>(
  node: GraphNode<S>,
  invariants: readonly MachineInvariant<S>[],
  violated: Set<string>,
  violations: MachineViolation<S>[],
): void {
  for (const inv of invariants) {
    if (!violated.has(inv.name) && !inv.check(node.state)) {
      violated.add(inv.name);
      violations.push({ name: inv.name, state: node.state, trace: node.trace });
    }
  }
}

function expandNode<S>(
  node: GraphNode<S>,
  rules: readonly MachineRule<S>[],
  add: (state: S, trace: string[]) => string,
): void {
  for (const rule of rules) {
    for (const next of rule.next(node.state)) {
      const nk = add(next, [...node.trace, rule.name]);
      if (!node.succ.includes(nk)) node.succ.push(nk);
    }
  }
}

function buildGraph<S>(
  initial: S,
  rules: readonly MachineRule<S>[],
  invariants: readonly MachineInvariant<S>[],
  maxStates: number,
): Graph<S> {
  const nodes = new Map<string, GraphNode<S>>();
  const queue: string[] = [];
  const add = (state: S, trace: string[]): string => {
    const k = stateKey(state);
    if (!nodes.has(k)) {
      nodes.set(k, { state, trace, succ: [] });
      queue.push(k);
    }
    return k;
  };
  add(initial, []);
  const violations: MachineViolation<S>[] = [];
  const violated = new Set<string>();
  let capped = false;
  while (queue.length) {
    if (nodes.size > maxStates) { capped = true; break; }
    const node = nodes.get(queue.shift()!)!;
    collectViolations(node, invariants, violated, violations);
    expandNode(node, rules, add);
  }
  return { nodes, violations, capped };
}

function findDeadlocks<S>(
  nodes: Map<string, GraphNode<S>>,
  isTerminal: (s: S) => boolean,
): MachineDeadlock<S>[] {
  const deadlocks: MachineDeadlock<S>[] = [];
  for (const [k, node] of nodes) {
    if (node.succ.every((nk) => nk === k) && !isTerminal(node.state)) {
      deadlocks.push({ state: node.state, trace: node.trace });
    }
  }
  return deadlocks;
}

function finishOrder(count: number, succIdx: readonly (readonly number[])[]): number[] {
  const visited = new Array<boolean>(count).fill(false);
  const order: number[] = [];
  for (let start = 0; start < count; start++) {
    if (visited[start]) continue;
    visited[start] = true;
    const stack: Array<[number, number]> = [[start, 0]];
    while (stack.length) {
      const top = stack[stack.length - 1]!;
      const [v, childIdx] = top;
      if (childIdx >= succIdx[v]!.length) {
        order.push(v);
        stack.pop();
        continue;
      }
      top[1] += 1;
      const w = succIdx[v]![childIdx]!;
      if (!visited[w]) { visited[w] = true; stack.push([w, 0]); }
    }
  }
  return order;
}

function floodComponent(
  root: number,
  reverse: readonly (readonly number[])[],
  compOf: number[],
  compId: number,
  comp: number[],
): void {
  const stack = [root];
  compOf[root] = compId;
  while (stack.length) {
    const v = stack.pop()!;
    comp.push(v);
    for (const w of reverse[v]!) {
      if (compOf[w] === -1) { compOf[w] = compId; stack.push(w); }
    }
  }
}

function stronglyConnected(
  count: number,
  succIdx: readonly (readonly number[])[],
): { comps: number[][]; compOf: number[] } {
  const reverse: number[][] = Array.from({ length: count }, () => []);
  succIdx.forEach((targets, v) => { for (const w of targets) reverse[w]!.push(v); });
  const compOf = new Array<number>(count).fill(-1);
  const comps: number[][] = [];
  const order = finishOrder(count, succIdx);
  for (let i = order.length - 1; i >= 0; i--) {
    const root = order[i]!;
    if (compOf[root] !== -1) continue;
    const comp: number[] = [];
    floodComponent(root, reverse, compOf, comps.length, comp);
    comps.push(comp);
  }
  return { comps, compOf };
}

function findLivelocks<S>(
  nodes: Map<string, GraphNode<S>>,
  keys: readonly string[],
  succIdx: readonly (readonly number[])[],
  comps: readonly (readonly number[])[],
  compOf: readonly number[],
  isTerminal: (s: S) => boolean,
): MachineLivelock<S>[] {
  const livelocks: MachineLivelock<S>[] = [];
  comps.forEach((comp, ci) => {
    const isBottom = comp.every((v) => succIdx[v]!.every((w) => compOf[w] === ci));
    if (!isBottom) return;
    if (comp.some((v) => isTerminal(nodes.get(keys[v]!)!.state))) return;
    const trapped = comp.length > 1 || succIdx[comp[0]!]!.includes(comp[0]!);
    if (!trapped) return;
    livelocks.push({
      states: comp.map((v) => nodes.get(keys[v]!)!.state),
      trace: nodes.get(keys[comp[0]!]!)!.trace,
    });
  });
  return livelocks;
}

export function exploreMachine<S>(opts: ExploreMachineOptions<S>): MachineResult<S> {
  const { initial, rules, declaredStates = [], invariants = [], maxStates = 20_000 } = opts;
  const terminalKeys = new Set((Array.isArray(opts.terminals) ? opts.terminals : []).map(stateKey));
  const isTerminal: (s: S) => boolean = typeof opts.terminals === 'function'
    ? opts.terminals
    : (s) => terminalKeys.has(stateKey(s));
  const { nodes, violations, capped } = buildGraph(initial, rules, invariants, maxStates);
  const unreachable = declaredStates.filter((s) => !nodes.has(stateKey(s)));
  const deadlocks = findDeadlocks(nodes, isTerminal);
  const keys = [...nodes.keys()];
  const index = new Map(keys.map((k, i) => [k, i] as const));
  const succIdx = keys.map((k) => nodes.get(k)!.succ.map((nk) => index.get(nk)!));
  const { comps, compOf } = stronglyConnected(keys.length, succIdx);
  const livelocks = findLivelocks(nodes, keys, succIdx, comps, compOf, isTerminal);
  const clean = violations.length === 0 && unreachable.length === 0 && deadlocks.length === 0 && livelocks.length === 0 && !capped;
  return {
    ok: clean,
    violations,
    unreachable: [...unreachable],
    deadlocks,
    livelocks,
    explored: nodes.size,
    exhaustive: !capped,
    reachable: [...nodes.values()].map((n) => n.state),
  };
}
