// WebAssembly entry point for Pathfinder.
// The files in pathfinder/ are copied unmodified from
// github.com/dakshdesai42/Pathfinder---Graph-Visualizer-

#include <algorithm>
#include <functional>
#include <limits>
#include <queue>
#include <stdexcept>
#include <utility>
#include <vector>

// The browser build has exceptions switched off, so graph.cpp's range checks
// become no-ops. The caller in src/router.ts only passes valid node ids.
#define throw (void)
#include "pathfinder/graph.cpp"
#undef throw
#include "pathfinder/dijkstra.cpp"

static std::vector<int> edges;   // u, v, weight, u, v, weight, ...
static std::vector<int> output;  // dist[0..n), then parent[0..n)

extern "C" {

__attribute__((export_name("reserve_edges")))
int* reserve_edges(int count) {
  edges.resize(static_cast<std::size_t>(count) * 3);
  return edges.data();
}

// Unreached nodes report a distance of -1.
__attribute__((export_name("route")))
int* route(int nodes, int source, int target) {
  Graph graph(nodes);
  for (std::size_t i = 0; i + 2 < edges.size(); i += 3) {
    graph.add_edge(edges[i], edges[i + 1], edges[i + 2]);
  }

  const DijkstraResult result = dijkstra(graph, source, target);

  output.resize(static_cast<std::size_t>(nodes) * 2);
  for (int i = 0; i < nodes; ++i) {
    const long long d = result.dist[i];
    output[i] = d > std::numeric_limits<int>::max() ? -1 : static_cast<int>(d);
    output[nodes + i] = result.parent[i];
  }
  return output.data();
}

}
