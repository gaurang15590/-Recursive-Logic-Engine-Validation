import { describe, it, expect } from 'vitest';
import { detectCycles, getCycleParticipants } from '../utils/cycleDetection';
import type { LogicGraph } from '../types/graph';

// ─── Helpers ──────────────────────────────────────────────────────────────────

let _id = 0;
function id() { return `node-${++_id}`; }

/** Build a LogicGraph from a simple edge-list spec for test convenience */
function buildGraph(spec: {
  nodes: string[];
  rootId: string;
  children?: Array<[string, string]>;   // [parent, child]
  links?:    Array<[string, string]>;   // [from, to]
}): LogicGraph {
  const nodes: LogicGraph['nodes'] = {};

  for (const nid of spec.nodes) {
    nodes[nid] = { id: nid, condition: `cond-${nid}`, children: [], linkedTo: null };
  }
  for (const [parent, child] of spec.children ?? []) {
    nodes[parent].children.push(child);
  }
  for (const [from, to] of spec.links ?? []) {
    nodes[from].linkedTo = to;
  }

  return { rootId: spec.rootId, nodes };
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('detectCycles()', () => {

  // ── No-cycle cases ──────────────────────────────────────────────────────────

  it('TC-01: single root node – no cycle', () => {
    const graph = buildGraph({ nodes: ['A'], rootId: 'A' });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(false);
    expect(result.cycleNodeIds.size).toBe(0);
    expect(result.cycleEdges.length).toBe(0);
  });

  it('TC-02: simple linear chain A→B→C – no cycle', () => {
    const graph = buildGraph({
      nodes: ['A', 'B', 'C'],
      rootId: 'A',
      children: [['A', 'B'], ['B', 'C']],
    });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(false);
  });

  it('TC-03: balanced binary tree – no cycle', () => {
    const graph = buildGraph({
      nodes: ['A', 'B', 'C', 'D', 'E'],
      rootId: 'A',
      children: [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E']],
    });
    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  it('TC-04: link edge to a node with no path back (no cycle)', () => {
    //  A → (child) B
    //  A ↳ (link)  C   (C is a sibling leaf, not an ancestor of A)
    const graph = buildGraph({
      nodes: ['A', 'B', 'C'],
      rootId: 'A',
      children: [['A', 'B'], ['A', 'C']],
      links: [['B', 'C']],        // B links forward to C – no back-edge
    });
    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  // ── Cycle cases ─────────────────────────────────────────────────────────────

  it('TC-05: direct self-link A→A – cycle detected', () => {
    const graph = buildGraph({
      nodes: ['A'],
      rootId: 'A',
      links: [['A', 'A']],
    });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
    expect(result.cycleNodeIds.has('A')).toBe(true);
  });

  it('TC-06: two-node loop A→B→A via linkedTo – cycle detected', () => {
    const graph = buildGraph({
      nodes: ['A', 'B'],
      rootId: 'A',
      children: [['A', 'B']],
      links: [['B', 'A']],   // B links back to A → loop
    });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
    expect(result.cycleNodeIds.has('A')).toBe(true);
    expect(result.cycleNodeIds.has('B')).toBe(true);
  });

  it('TC-07: three-node loop A→B→C→A – all three flagged', () => {
    const graph = buildGraph({
      nodes: ['A', 'B', 'C'],
      rootId: 'A',
      children: [['A', 'B'], ['B', 'C']],
      links: [['C', 'A']],   // C links back to A
    });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
    expect(result.cycleNodeIds.has('A')).toBe(true);
    expect(result.cycleNodeIds.has('B')).toBe(true);
    expect(result.cycleNodeIds.has('C')).toBe(true);
  });

  it('TC-08: deep chain with back-edge to ancestor – cycle detected', () => {
    // A → B → C → D → E   and  E links back to B
    const graph = buildGraph({
      nodes: ['A', 'B', 'C', 'D', 'E'],
      rootId: 'A',
      children: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E']],
      links: [['E', 'B']],
    });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
    // B…E are all on the cycle; A is upstream but not on the cycle edge itself
    expect(result.cycleNodeIds.has('B')).toBe(true);
    expect(result.cycleNodeIds.has('E')).toBe(true);
  });

  it('TC-09: cycle in a disconnected sub-component – detected', () => {
    // Root A has no outgoing edges. Separate component B→C→B (cycle)
    const graph = buildGraph({
      nodes: ['A', 'B', 'C'],
      rootId: 'A',
      children: [['B', 'C']],
      links: [['C', 'B']],
    });
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
    expect(result.cycleNodeIds.has('B')).toBe(true);
    expect(result.cycleNodeIds.has('C')).toBe(true);
    // A itself should NOT be flagged
    expect(result.cycleNodeIds.has('A')).toBe(false);
  });

  it('TC-10: cycle via children only (no linkedTo) – detected', () => {
    // Simulate a child reference pointing back (unusual but should be caught)
    const graph: LogicGraph = {
      rootId: 'A',
      nodes: {
        A: { id: 'A', condition: '', children: ['B'], linkedTo: null },
        B: { id: 'B', condition: '', children: ['A'], linkedTo: null }, // back to A via children
      },
    };
    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
  });

  // ── getCycleParticipants ─────────────────────────────────────────────────────

  it('TC-11: getCycleParticipants returns empty set for clean graph', () => {
    const graph = buildGraph({
      nodes: ['A', 'B', 'C'],
      rootId: 'A',
      children: [['A', 'B'], ['B', 'C']],
    });
    expect(getCycleParticipants(graph).size).toBe(0);
  });

  it('TC-12: getCycleParticipants returns cycle nodes only', () => {
    // A → B → C → B  (cycle is B↔C; A is upstream)
    const graph = buildGraph({
      nodes: ['A', 'B', 'C'],
      rootId: 'A',
      children: [['A', 'B'], ['B', 'C']],
      links: [['C', 'B']],
    });
    const participants = getCycleParticipants(graph);
    expect(participants.has('B')).toBe(true);
    expect(participants.has('C')).toBe(true);
    expect(participants.has('A')).toBe(false);
  });

  // ── Edge cases ───────────────────────────────────────────────────────────────

  it('TC-13: node with dangling linkedTo reference (target deleted) – no crash', () => {
    const graph: LogicGraph = {
      rootId: 'A',
      nodes: {
        A: { id: 'A', condition: '', children: [], linkedTo: 'GHOST' }, // GHOST does not exist
      },
    };
    expect(() => detectCycles(graph)).not.toThrow();
    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  it('TC-14: empty nodes map – no crash', () => {
    const graph: LogicGraph = { rootId: 'X', nodes: {} };
    expect(() => detectCycles(graph)).not.toThrow();
    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  it('TC-15: large linear chain (500 nodes) – no stack overflow', () => {
    const nodeIds = Array.from({ length: 500 }, (_, i) => `n${i}`);
    const children: Array<[string, string]> = nodeIds
      .slice(0, -1)
      .map((nid, i) => [nid, `n${i + 1}`]);

    const graph = buildGraph({ nodes: nodeIds, rootId: 'n0', children });
    expect(() => detectCycles(graph)).not.toThrow();
    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  it('TC-16: large linear chain with back-edge at tail – cycle detected, no stack overflow', () => {
    const nodeIds = Array.from({ length: 500 }, (_, i) => `n${i}`);
    const children: Array<[string, string]> = nodeIds
      .slice(0, -1)
      .map((nid, i) => [nid, `n${i + 1}`]);

    const graph = buildGraph({
      nodes: nodeIds,
      rootId: 'n0',
      children,
      links: [['n499', 'n0']], // tail links back to head
    });
    expect(detectCycles(graph).hasCycle).toBe(true);
  });
});
