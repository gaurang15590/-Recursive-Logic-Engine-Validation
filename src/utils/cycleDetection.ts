import type { LogicGraph, CycleDetectionResult } from '../types/graph';

// Re-export so consumers can get the type from this module directly
export type { CycleDetectionResult };

/**
 * Detects cycles in the logic graph using an iterative Depth-First Search
 * with a three-colour marking scheme:
 *
 *   WHITE (0) – not yet visited
 *   GRAY  (1) – currently on the recursion stack (being explored)
 *   BLACK (2) – fully processed
 *
 * A back-edge (grey → grey) signals a cycle.
 * When a back-edge is found (currentNode → ancestor), we walk back along the
 * active GRAY path from `currentNode` to `ancestor` and mark every node on
 * that path as a cycle participant. This correctly flags ALL intermediate nodes
 * (e.g. in A→B→C→A, nodes A, B, and C are all flagged — not just A and C).
 *
 * Each node's outgoing edges are: its `children` array AND its `linkedTo`
 * target (when set).
 *
 * Time complexity : O(V + E)  (each node/edge visited at most twice)
 * Space complexity: O(V)
 */
export function detectCycles(graph: LogicGraph): CycleDetectionResult {
  const { nodes } = graph;

  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color: Record<string, number> = {};
  const cycleNodeIds = new Set<string>();
  const cycleEdges: Array<[string, string]> = [];

  // Initialise all nodes as WHITE
  for (const id of Object.keys(nodes)) {
    color[id] = WHITE;
  }

  /**
   * Returns the list of direct successors for a given node.
   * Both `children` (structural) and `linkedTo` (reference) are edges.
   */
  function getNeighbours(nodeId: string): string[] {
    const node = nodes[nodeId];
    if (!node) return [];
    const neighbours = [...node.children];
    if (node.linkedTo && nodes[node.linkedTo]) {
      neighbours.push(node.linkedTo);
    }
    return neighbours;
  }

  /**
   * Iterative DFS stack frame.
   * `path` is the ordered list of GRAY node IDs currently on the active DFS
   * stack — used to trace full cycle membership when a back-edge is found.
   */
  function dfs(startId: string): void {
    if (color[startId] !== WHITE) return;

    // Each frame: current node id, its neighbours, next neighbour index
    const stack: Array<{ id: string; neighbours: string[]; ni: number }> = [];
    // Parallel array tracking the active "path" (GRAY ancestors in order)
    const grayPath: string[] = [];

    color[startId] = GRAY;
    grayPath.push(startId);
    stack.push({ id: startId, neighbours: getNeighbours(startId), ni: 0 });

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const { id, neighbours, ni } = frame;

      if (ni < neighbours.length) {
        const neighbour = neighbours[ni];
        frame.ni += 1;

        if (!nodes[neighbour]) continue; // dangling reference – skip

        if (color[neighbour] === GRAY) {
          // Back-edge: record the edge
          cycleEdges.push([id, neighbour]);

          // Walk back along grayPath to find `neighbour` and mark every node
          // from `neighbour` up to and including the current `id` as on-cycle.
          const ancestorIdx = grayPath.lastIndexOf(neighbour);
          if (ancestorIdx !== -1) {
            for (let i = ancestorIdx; i < grayPath.length; i++) {
              cycleNodeIds.add(grayPath[i]);
            }
          } else {
            // Safety fallback: just mark the two endpoints
            cycleNodeIds.add(id);
            cycleNodeIds.add(neighbour);
          }
        } else if (color[neighbour] === WHITE) {
          color[neighbour] = GRAY;
          grayPath.push(neighbour);
          stack.push({ id: neighbour, neighbours: getNeighbours(neighbour), ni: 0 });
        }
        // BLACK neighbours are already fully processed — no cycle via them
      } else {
        // All neighbours processed — mark BLACK and pop
        color[id] = BLACK;
        grayPath.pop();
        stack.pop();
      }
    }
  }

  // Run DFS from every node to handle disconnected components
  for (const id of Object.keys(nodes)) {
    if (color[id] === WHITE) {
      dfs(id);
    }
  }

  return {
    hasCycle: cycleNodeIds.size > 0,
    cycleNodeIds,
    cycleEdges,
  };
}

/**
 * Convenience: returns only the set of node IDs that are *directly* on a
 * cycle edge (i.e. the "offending" nodes the UI should highlight in red).
 */
export function getCycleParticipants(graph: LogicGraph): Set<string> {
  return detectCycles(graph).cycleNodeIds;
}
