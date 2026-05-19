// ── Core types ──────────────────────────────────────────────────────────────

export interface Vertex {
  id: string;
  x: number;
  y: number;
  label: string;
}

/** Edges are always stored with the lexicographically smaller ID first. */
export type Edge = [string, string];

export interface GraphState {
  vertices: Vertex[];
  edges: Edge[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Returns a canonical (sorted) edge pair. */
export function normalizeEdge(u: string, v: string): Edge {
  return u <= v ? [u, v] : [v, u];
}

/** Compute degree of every vertex in the graph. */
export function getDegrees(graph: GraphState): Map<string, number> {
  const deg = new Map<string, number>();
  for (const v of graph.vertices) deg.set(v.id, 0);
  for (const [u, v] of graph.edges) {
    deg.set(u, (deg.get(u) ?? 0) + 1);
    deg.set(v, (deg.get(v) ?? 0) + 1);
  }
  return deg;
}

/** Returns true iff u and v are connected by an edge. */
export function hasEdge(graph: GraphState, u: string, v: string): boolean {
  const [a, b] = normalizeEdge(u, v);
  return graph.edges.some(([eu, ev]) => eu === a && ev === b);
}

/** Generate adjacency matrix as a 2D array. Returns a matrix with sorted vertex IDs. */
export function getAdjacencyMatrix(graph: GraphState): {
  matrix: number[][];
  vertexIds: string[];
} {
  const vertexIds = graph.vertices.map((v) => v.id).sort();
  const size = vertexIds.length;
  const matrix = Array(size)
    .fill(null)
    .map(() => Array(size).fill(0));

  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (i !== j && hasEdge(graph, vertexIds[i], vertexIds[j])) {
        matrix[i][j] = 1;
      }
    }
  }

  return { matrix, vertexIds };
}

// ── Degree Progression Function μ ────────────────────────────────────────────
//
// For every unordered pair {u, v}:
//   • same degree   + adjacent     → remove edge
//   • same degree   + not adjacent → add edge
//   • different deg + adjacent     → keep edge
//   • different deg + not adjacent → no edge created
//
// All degrees are computed from the current graph before any changes are made.

export function applyMu(graph: GraphState): GraphState {
  const deg = getDegrees(graph);
  const vs = graph.vertices;
  const newEdges: Edge[] = [];

  for (let i = 0; i < vs.length; i++) {
    for (let j = i + 1; j < vs.length; j++) {
      const uid = vs[i].id;
      const vid = vs[j].id;
      const du = deg.get(uid) ?? 0;
      const dv = deg.get(vid) ?? 0;
      const adj = hasEdge(graph, uid, vid);

      if (du === dv) {
        if (!adj) newEdges.push(normalizeEdge(uid, vid)); // add
        // if adj → remove (omit)
      } else {
        if (adj) newEdges.push(normalizeEdge(uid, vid)); // keep
        // if !adj → stay absent
      }
    }
  }

  // Vertices keep their original positions; only topology changes.
  return { vertices: vs, edges: newEdges };
}

// ── Simulation ───────────────────────────────────────────────────────────────

/** Canonical string for a graph's edge set (vertex positions are ignored). */
export function serializeEdges(edges: Edge[]): string {
  return edges
    .map(([u, v]) => `${u}~${v}`)
    .sort()
    .join('|');
}

/** Stable cache key based on graph topology (ignores vertex positions/labels). */
export function buildGraphKey(graph: GraphState): string {
  const sortedVertexIds = graph.vertices.map((v) => v.id).sort().join(',');
  const edgeKey = serializeEdges(graph.edges);
  return `v:${sortedVertexIds}::e:${edgeKey}`;
}

export interface SimulationResult {
  generations: GraphState[];
  /** Index within `generations` where the cycle begins. */
  cycleStart: number;
  /** Number of graphs in the repeating cycle. */
  cycleLength: number;
}

/** Run μ repeatedly until the edge set repeats, then report the cycle. */
export function simulate(initial: GraphState): SimulationResult {
  const generations: GraphState[] = [initial];
  const seen = new Map<string, number>();
  seen.set(serializeEdges(initial.edges), 0);

  let current = initial;

  while (generations.length <= 500) {
    const next = applyMu(current);
    const key = serializeEdges(next.edges);

    if (seen.has(key)) {
      const cycleStart = seen.get(key)!;
      return {
        generations,
        cycleStart,
        cycleLength: generations.length - cycleStart,
      };
    }

    seen.set(key, generations.length);
    generations.push(next);
    current = next;
  }

  // Safety: shouldn't happen for finite graphs, but guard anyway.
  return { generations, cycleStart: -1, cycleLength: 0 };
}
