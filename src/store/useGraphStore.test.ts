/**
 * Tests for the graph reducer logic (extracted and tested in isolation).
 *
 * We test the pure data-transformation functions rather than the React hook
 * so these run in a plain Node.js environment without a DOM.
 */
import { describe, it, expect } from 'vitest';
import { detectCycles } from '../utils/cycleDetection';
import type { LogicGraph, LogicNode } from '../types/graph';
import { generateId } from '../utils/generateId';

// ─── Minimal reducer helpers (mirrors useGraphStore reducer logic) ────────────

function makeNode(id: string, condition = ''): LogicNode {
  return { id, condition, children: [], linkedTo: null };
}

function addChild(graph: LogicGraph, parentId: string): LogicGraph {
  const childId = generateId();
  const parent = graph.nodes[parentId];
  return {
    ...graph,
    nodes: {
      ...graph.nodes,
      [childId]: makeNode(childId),
      [parentId]: { ...parent, children: [...parent.children, childId] },
    },
  };
}

function deleteNode(graph: LogicGraph, nodeId: string): LogicGraph {
  if (nodeId === graph.rootId) return graph;

  // Recursively collect descendants
  const toDelete = new Set<string>();
  const stack = [nodeId];
  while (stack.length) {
    const current = stack.pop()!;
    toDelete.add(current);
    for (const c of graph.nodes[current]?.children ?? []) {
      if (!toDelete.has(c)) stack.push(c);
    }
  }

  const result: LogicGraph['nodes'] = {};
  for (const [id, node] of Object.entries(graph.nodes)) {
    if (toDelete.has(id)) continue;
    result[id] = {
      ...node,
      children: node.children.filter((c) => !toDelete.has(c)),
      linkedTo: node.linkedTo && toDelete.has(node.linkedTo) ? null : node.linkedTo,
    };
  }
  return { ...graph, nodes: result };
}

function linkNode(graph: LogicGraph, fromId: string, toId: string): LogicGraph {
  if (fromId === toId) return graph;
  const node = graph.nodes[fromId];
  return {
    ...graph,
    nodes: { ...graph.nodes, [fromId]: { ...node, linkedTo: toId } },
  };
}

function unlinkNode(graph: LogicGraph, nodeId: string): LogicGraph {
  const node = graph.nodes[nodeId];
  return {
    ...graph,
    nodes: { ...graph.nodes, [nodeId]: { ...node, linkedTo: null } },
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Graph store reducer operations', () => {

  // ── addChild ────────────────────────────────────────────────────────────────

  it('TC-S01: addChild creates a new node under the parent', () => {
    const rootId = 'root';
    const graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    const next = addChild(graph, rootId);

    expect(Object.keys(next.nodes).length).toBe(2);
    expect(next.nodes[rootId].children.length).toBe(1);

    const childId = next.nodes[rootId].children[0];
    expect(next.nodes[childId]).toBeDefined();
    expect(next.nodes[childId].children).toEqual([]);
    expect(next.nodes[childId].linkedTo).toBeNull();
  });

  it('TC-S02: addChild twice creates two independent children', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    graph = addChild(graph, rootId);

    expect(graph.nodes[rootId].children.length).toBe(2);
    const [c1, c2] = graph.nodes[rootId].children;
    expect(c1).not.toBe(c2);
  });

  it('TC-S03: addChild on a grandchild (deep nesting)', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];
    graph = addChild(graph, childId);
    const grandChildId = graph.nodes[childId].children[0];

    expect(Object.keys(graph.nodes).length).toBe(3);
    expect(graph.nodes[grandChildId]).toBeDefined();
  });

  // ── deleteNode ──────────────────────────────────────────────────────────────

  it('TC-S04: deleteNode removes the node and its descendants', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];
    graph = addChild(graph, childId);
    // root → child → grandchild  (3 nodes total)

    graph = deleteNode(graph, childId);

    // Only root should remain
    expect(Object.keys(graph.nodes).length).toBe(1);
    expect(graph.nodes[rootId]).toBeDefined();
    expect(graph.nodes[rootId].children.length).toBe(0);
  });

  it('TC-S05: deleteNode on root is a no-op', () => {
    const rootId = 'root';
    const graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    const next = deleteNode(graph, rootId);
    expect(next).toBe(graph); // exact same reference – nothing changed
  });

  it('TC-S06: deleteNode purges linkedTo references pointing at deleted nodes', () => {
    // root → A, root → B;  A links to B
    // Delete B → root.children should not include B; A.linkedTo should be null
    const rootId = 'root';
    const aId = 'A';
    const bId = 'B';
    const graph: LogicGraph = {
      rootId,
      nodes: {
        [rootId]: { ...makeNode(rootId), children: [aId, bId] },
        [aId]:    { ...makeNode(aId),    linkedTo: bId },
        [bId]:    makeNode(bId),
      },
    };

    const next = deleteNode(graph, bId);

    expect(next.nodes[bId]).toBeUndefined();
    expect(next.nodes[aId].linkedTo).toBeNull();       // purged
    expect(next.nodes[rootId].children).toEqual([aId]); // B removed
  });

  // ── linkNode / unlinkNode ───────────────────────────────────────────────────

  it('TC-S07: linkNode sets linkedTo on the source node', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };
    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];

    graph = linkNode(graph, rootId, childId);
    expect(graph.nodes[rootId].linkedTo).toBe(childId);
  });

  it('TC-S08: linkNode is a no-op for self-link', () => {
    const rootId = 'root';
    const graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    const next = linkNode(graph, rootId, rootId);
    expect(next).toBe(graph); // unchanged
    expect(next.nodes[rootId].linkedTo).toBeNull();
  });

  it('TC-S09: unlinkNode clears linkedTo', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };
    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];

    graph = linkNode(graph, childId, rootId);
    expect(graph.nodes[childId].linkedTo).toBe(rootId);

    graph = unlinkNode(graph, childId);
    expect(graph.nodes[childId].linkedTo).toBeNull();
  });

  // ── Integration: store ops + cycle detection ─────────────────────────────────

  it('TC-I01: clean tree – no cycle detected after adding children', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    graph = addChild(graph, rootId);
    const [c1] = graph.nodes[rootId].children;
    graph = addChild(graph, c1);

    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  it('TC-I02: cycle introduced by linkNode and detected', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];
    graph = addChild(graph, childId);
    const grandChildId = graph.nodes[childId].children[0];

    // Create loop: grandchild links back to root
    graph = linkNode(graph, grandChildId, rootId);

    const result = detectCycles(graph);
    expect(result.hasCycle).toBe(true);
    expect(result.cycleNodeIds.has(grandChildId)).toBe(true);
    expect(result.cycleNodeIds.has(rootId)).toBe(true);
  });

  it('TC-I03: cycle removed after unlinkNode – graph becomes valid', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];

    // Create cycle
    graph = linkNode(graph, childId, rootId);
    expect(detectCycles(graph).hasCycle).toBe(true);

    // Break cycle
    graph = unlinkNode(graph, childId);
    expect(detectCycles(graph).hasCycle).toBe(false);
  });

  it('TC-I04: cycle removed after deleting the back-edge node', () => {
    const rootId = 'root';
    let graph: LogicGraph = { rootId, nodes: { [rootId]: makeNode(rootId) } };

    graph = addChild(graph, rootId);
    const childId = graph.nodes[rootId].children[0];
    graph = linkNode(graph, childId, rootId); // cycle

    expect(detectCycles(graph).hasCycle).toBe(true);

    graph = deleteNode(graph, childId);
    expect(detectCycles(graph).hasCycle).toBe(false);
    expect(Object.keys(graph.nodes).length).toBe(1);
  });
});
