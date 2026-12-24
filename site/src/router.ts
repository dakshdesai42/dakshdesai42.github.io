import wasmData from './pathfinder.wasm?inline';

/* Pathfinder's own C++ (see cpp/), compiled to WebAssembly. */

export type Edges = Int32Array; // u, v, weight, u, v, weight, …
export interface Solution { dist: Int32Array; parent: Int32Array }
export type Solver = (nodes: number, edges: Edges, source: number, target: number) => Solution;

interface PathfinderExports {
  memory: WebAssembly.Memory;
  _initialize(): void;
  reserve_edges(count: number): number;
  route(nodes: number, source: number, target: number): number;
}

export const loadPathfinder = async (): Promise<Solver> => {
  const bytes = Uint8Array.from(atob(wasmData.slice(wasmData.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const quiet = () => 0; // the C++ runtime links stdio, but nothing prints
  const { instance } = await WebAssembly.instantiate(bytes, {
    wasi_snapshot_preview1: { fd_close: quiet, fd_seek: quiet, fd_write: quiet }
  });
  const cpp = instance.exports as unknown as PathfinderExports;
  cpp._initialize();

  return (nodes, edges, source, target) => {
    // Memory can grow during a call, so make each view just before using it
    const input = cpp.reserve_edges(edges.length / 3);
    new Int32Array(cpp.memory.buffer, input, edges.length).set(edges);
    const output = cpp.route(nodes, source, target);
    const result = new Int32Array(cpp.memory.buffer, output, nodes * 2).slice();
    return { dist: result.subarray(0, nodes), parent: result.subarray(nodes) };
  };
};
