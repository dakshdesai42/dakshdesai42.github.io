import wasmData from './pathfinder.wasm?inline';
import { LAYOUTS, isStop, type LineId } from './data';

/* Trips are routed by Pathfinder's own C++ (see cpp/), compiled to WebAssembly.
   A graph node is a (station, line) pair, so changing lines has its own cost. */

export const RIDE = 2;
export const CHANGE = 3;

export type Edges = Int32Array; // u, v, weight, u, v, weight, …
export interface Solution { dist: Int32Array; parent: Int32Array }
export type Solver = (nodes: number, edges: Edges, source: number, target: number) => Solution;

interface PathfinderExports {
  memory: WebAssembly.Memory;
  _initialize(): void;
  reserve_edges(count: number): number;
  route(nodes: number, source: number, target: number): number;
}

let solveCpp: Solver;

export const loadPathfinder = async () => {
  const bytes = Uint8Array.from(atob(wasmData.slice(wasmData.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const quiet = () => 0; // the C++ runtime links stdio, but nothing prints
  const { instance } = await WebAssembly.instantiate(bytes, {
    wasi_snapshot_preview1: { fd_close: quiet, fd_seek: quiet, fd_write: quiet }
  });
  const cpp = instance.exports as unknown as PathfinderExports;
  cpp._initialize();

  solveCpp = (nodes, edges, source, target) => {
    // Memory can grow during a call, so make each view just before using it
    const input = cpp.reserve_edges(edges.length / 3);
    new Int32Array(cpp.memory.buffer, input, edges.length).set(edges);
    const output = cpp.route(nodes, source, target);
    const result = new Int32Array(cpp.memory.buffer, output, nodes * 2).slice();
    return { dist: result.subarray(0, nodes), parent: result.subarray(nodes) };
  };
  return solveCpp;
};

/* ---------- The network as a graph ---------- */

const states: [station: string, line: LineId][] = [];
const ids = new Map<string, number>();
const fixedEdges: number[] = [];
const TARGET = 0; // lowest id, so it settles right after the first platform that reaches it
const SOURCE = 1;

(Object.entries(LAYOUTS.landscape.lines) as [LineId, (typeof LAYOUTS.landscape.lines)[LineId]][]).forEach(([line, points]) => {
  points.filter(isStop).forEach(([station], i) => {
    const id = states.push([station, line]) + 1;
    ids.set(`${station}|${line}`, id);
    if (i) fixedEdges.push(id - 1, id, RIDE);
  });
});

export const platforms = (station: string) =>
  states.flatMap(([s], i) => (s === station ? [i + 2] : []));

new Set(states.map(([s]) => s)).forEach((station) => {
  const all = platforms(station);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => fixedEdges.push(a, b, CHANGE)));
});

export const callsAt = (station: string, line: LineId) => ids.has(`${station}|${line}`);

export interface Step { station: string; cost: number; next: string }
export interface Route { path: [station: string, line: LineId][]; cost: number; steps: Step[] }
export interface Leg { line: LineId; stops: string[] }

export const findRoute = (from: string, to: string, solve: Solver = solveCpp): Route => {
  const edges = Int32Array.from([
    ...fixedEdges,
    ...platforms(from).flatMap((p) => [SOURCE, p, 0]),
    ...platforms(to).flatMap((p) => [p, TARGET, 0])
  ]);
  const { dist, parent } = solve(states.length + 2, edges, SOURCE, TARGET);

  const nodes: number[] = [];
  for (let n = parent[TARGET]; n !== SOURCE; n = parent[n]) nodes.unshift(n);
  const last = nodes[nodes.length - 1];

  // The heap pops by (cost, id), so sorting that way replays the visiting order
  const order = states.map((_, i) => i + 2)
    .filter((n) => dist[n] >= 0)
    .sort((a, b) => dist[a] - dist[b] || a - b);
  const steps: Step[] = [];
  for (const n of order.slice(0, order.indexOf(last) + 1)) {
    const station = states[n - 2][0];
    if (!steps.some((s) => s.station === station)) steps.push({ station, cost: dist[n], next: '' });
  }
  steps.forEach((step, i) => {
    const following = steps[i + 1];
    if (following) step.next = following.station;
  });

  return { path: nodes.map((n) => states[n - 2]), cost: dist[TARGET], steps };
};

// Group a path into rides, one per line used
export const toLegs = (path: Route['path']) => {
  const legs: Leg[] = [];
  path.forEach(([station, line]) => {
    const leg = legs[legs.length - 1];
    if (leg?.line === line) leg.stops.push(station);
    else legs.push({ line, stops: [station] });
  });
  return legs.filter((leg) => leg.stops.length > 1);
};

/* ---------- The same algorithm in JavaScript, for the race ---------- */

export const solveJs: Solver = (nodes, edges, source, target) => {
  const near: number[][] = Array.from({ length: nodes }, () => []);
  for (let i = 0; i < edges.length; i += 3) {
    near[edges[i]].push(edges[i + 1], edges[i + 2]);
    near[edges[i + 1]].push(edges[i], edges[i + 2]);
  }
  const dist = new Int32Array(nodes).fill(-1);
  const parent = new Int32Array(nodes).fill(-1);
  const settled = new Uint8Array(nodes);

  // Binary min-heap ordered by (cost, id), stored flat
  const heap: number[] = [0, source];
  const less = (a: number, b: number) => heap[a] < heap[b] || (heap[a] === heap[b] && heap[a + 1] < heap[b + 1]);
  const swap = (a: number, b: number) => {
    const cost = heap[a], id = heap[a + 1];
    heap[a] = heap[b]; heap[a + 1] = heap[b + 1];
    heap[b] = cost; heap[b + 1] = id;
  };
  dist[source] = 0;

  while (heap.length) {
    const cost = heap[0], u = heap[1];
    const id = heap.pop()!, c = heap.pop()!;
    if (heap.length) {
      heap[0] = c; heap[1] = id;
      for (let i = 0; ;) {
        const left = 2 * i + 2, right = left + 2;
        let least = i;
        if (left < heap.length && less(left, least)) least = left;
        if (right < heap.length && less(right, least)) least = right;
        if (least === i) break;
        swap(i, least);
        i = least;
      }
    }
    if (settled[u]) continue;
    settled[u] = 1;
    if (u === target) break;
    const list = near[u];
    for (let k = 0; k < list.length; k += 2) {
      const v = list[k], next = cost + list[k + 1];
      if (settled[v] || (dist[v] >= 0 && next >= dist[v])) continue;
      dist[v] = next;
      parent[v] = u;
      let i = heap.push(next, v) - 2;
      while (i > 0) {
        const up = ((i / 2 - 1) >> 1) * 2;
        if (!less(i, up)) break;
        swap(i, up);
        i = up;
      }
    }
  }
  return { dist, parent };
};
