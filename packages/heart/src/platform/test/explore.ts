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

export function exploreMachine<S>(opts: ExploreMachineOptions<S>): MachineResult<S> {
  const { initial, rules, declaredStates = [], invariants = [], maxStates = 20_000 } = opts;
  const key = (s: S): string => JSON.stringify(s);
  const terminalKeys = new Set((Array.isArray(opts.terminals) ? opts.terminals : []).map(key));
  const isTerminal: (s: S) => boolean = typeof opts.terminals === 'function'
    ? opts.terminals
    : (s) => terminalKeys.has(key(s));

  interface Node { state: S; trace: string[]; succ: string[] }
  const nodes = new Map<string, Node>();
  const queue: string[] = [];
  const add = (state: S, trace: string[]): string => {
    const k = key(state);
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

  const unreachable = declaredStates.filter((s) => !nodes.has(key(s)));
  const deadlocks: MachineDeadlock<S>[] = [];
  for (const [k, node] of nodes) {
    const effective = node.succ.filter((nk) => nk !== k);
    if (effective.length === 0 && !isTerminal(node.state)) {
      deadlocks.push({ state: node.state, trace: node.trace });
    }
  }

  const keys = [...nodes.keys()];
  const index = new Map(keys.map((k, i) => [k, i] as const));
  const succIdx = keys.map((k) => nodes.get(k)!.succ.map((nk) => index.get(nk)!));
  const visited = new Array<boolean>(keys.length).fill(false);
  const order: number[] = [];
  for (let start = 0; start < keys.length; start++) {
    if (visited[start]) continue;
    const stack: Array<[number, number]> = [[start, 0]];
    visited[start] = true;
    while (stack.length) {
      const top = stack[stack.length - 1]!;
      const [v, childIdx] = top;
      if (childIdx < succIdx[v]!.length) {
        top[1] += 1;
        const w = succIdx[v]![childIdx]!;
        if (!visited[w]) { visited[w] = true; stack.push([w, 0]); }
      } else {
        order.push(v);
        stack.pop();
      }
    }
  }
  const reverse: number[][] = keys.map(() => []);
  keys.forEach((_, v) => { for (const w of succIdx[v]!) reverse[w]!.push(v); });
  const compOf = new Array<number>(keys.length).fill(-1);
  const comps: number[][] = [];
  for (let i = order.length - 1; i >= 0; i--) {
    const root = order[i]!;
    if (compOf[root] !== -1) continue;
    const comp: number[] = [];
    const stack = [root];
    compOf[root] = comps.length;
    while (stack.length) {
      const v = stack.pop()!;
      comp.push(v);
      for (const w of reverse[v]!) {
        if (compOf[w] === -1) { compOf[w] = comps.length; stack.push(w); }
      }
    }
    comps.push(comp);
  }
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

  return {
    ok: violations.length === 0 && unreachable.length === 0 && deadlocks.length === 0 && livelocks.length === 0 && !capped,
    violations,
    unreachable: [...unreachable],
    deadlocks,
    livelocks,
    explored: nodes.size,
    exhaustive: !capped,
    reachable: [...nodes.values()].map((n) => n.state),
  };
}
