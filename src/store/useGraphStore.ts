import { useReducer, useCallback, useMemo } from 'react';
import type { LogicGraph, LogicNode } from '../types/graph';
import { detectCycles, type CycleDetectionResult } from '../utils/cycleDetection';
import { generateId } from '../utils/generateId';

// ─── Actions ──────────────────────────────────────────────────────────────────

type Action =
  | { type: 'ADD_CHILD';     parentId: string }
  | { type: 'DELETE_NODE';   nodeId: string }
  | { type: 'UPDATE_CONDITION'; nodeId: string; condition: string }
  | { type: 'LINK_NODE';     fromId: string; toId: string }
  | { type: 'UNLINK_NODE';   nodeId: string }
  | { type: 'RESET' };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeNode(id: string): LogicNode {
  return { id, condition: '', children: [], linkedTo: null };
}

/**
 * Recursively collects all descendant IDs (owned children only, not links)
 * so we can bulk-remove a subtree when a node is deleted.
 */
function collectDescendants(
  nodes: Record<string, LogicNode>,
  nodeId: string,
  acc: Set<string> = new Set(),
): Set<string> {
  const node = nodes[nodeId];
  if (!node) return acc;
  for (const childId of node.children) {
    if (!acc.has(childId)) {
      acc.add(childId);
      collectDescendants(nodes, childId, acc);
    }
  }
  return acc;
}

/**
 * Removes all references to `deletedIds` from the graph
 * (children arrays and linkedTo fields) and returns a clean clone.
 */
function purgeReferences(
  nodes: Record<string, LogicNode>,
  deletedIds: Set<string>,
): Record<string, LogicNode> {
  const result: Record<string, LogicNode> = {};
  for (const [id, node] of Object.entries(nodes)) {
    if (deletedIds.has(id)) continue;
    result[id] = {
      ...node,
      children: node.children.filter((c) => !deletedIds.has(c)),
      linkedTo:
        node.linkedTo && deletedIds.has(node.linkedTo) ? null : node.linkedTo,
    };
  }
  return result;
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

function createInitialGraph(): LogicGraph {
  const rootId = generateId();
  return {
    rootId,
    nodes: { [rootId]: makeNode(rootId) },
  };
}

function reducer(state: LogicGraph, action: Action): LogicGraph {
  switch (action.type) {

    case 'ADD_CHILD': {
      const { parentId } = action;
      const parent = state.nodes[parentId];
      if (!parent) return state;

      const childId = generateId();
      return {
        ...state,
        nodes: {
          ...state.nodes,
          [childId]: makeNode(childId),
          [parentId]: { ...parent, children: [...parent.children, childId] },
        },
      };
    }

    case 'DELETE_NODE': {
      const { nodeId } = action;
      if (nodeId === state.rootId) return state; // root is permanent

      // Gather everything to remove
      const toDelete = collectDescendants(state.nodes, nodeId);
      toDelete.add(nodeId);

      const cleanedNodes = purgeReferences(state.nodes, toDelete);
      return { ...state, nodes: cleanedNodes };
    }

    case 'UPDATE_CONDITION': {
      const { nodeId, condition } = action;
      const node = state.nodes[nodeId];
      if (!node) return state;
      return {
        ...state,
        nodes: { ...state.nodes, [nodeId]: { ...node, condition } },
      };
    }

    case 'LINK_NODE': {
      const { fromId, toId } = action;
      const node = state.nodes[fromId];
      if (!node || fromId === toId) return state;
      return {
        ...state,
        nodes: {
          ...state.nodes,
          [fromId]: { ...node, linkedTo: toId },
        },
      };
    }

    case 'UNLINK_NODE': {
      const { nodeId } = action;
      const node = state.nodes[nodeId];
      if (!node) return state;
      return {
        ...state,
        nodes: {
          ...state.nodes,
          [nodeId]: { ...node, linkedTo: null },
        },
      };
    }

    case 'RESET':
      return createInitialGraph();

    default:
      return state;
  }
}

// ─── Public hook ──────────────────────────────────────────────────────────────

export interface UseGraphStore {
  graph: LogicGraph;
  cycleResult: CycleDetectionResult;
  addChild:         (parentId: string) => void;
  deleteNode:       (nodeId: string)   => void;
  updateCondition:  (nodeId: string, condition: string) => void;
  linkNode:         (fromId: string, toId: string)      => void;
  unlinkNode:       (nodeId: string)   => void;
  reset:            () => void;
}

export function useGraphStore(): UseGraphStore {
  const [graph, dispatch] = useReducer(reducer, undefined, createInitialGraph);

  // Re-run cycle detection whenever the graph changes
  const cycleResult = useMemo(() => detectCycles(graph), [graph]);

  const addChild        = useCallback((parentId: string)   => dispatch({ type: 'ADD_CHILD', parentId }), []);
  const deleteNode      = useCallback((nodeId: string)     => dispatch({ type: 'DELETE_NODE', nodeId }), []);
  const updateCondition = useCallback((nodeId: string, condition: string) =>
    dispatch({ type: 'UPDATE_CONDITION', nodeId, condition }), []);
  const linkNode        = useCallback((fromId: string, toId: string) =>
    dispatch({ type: 'LINK_NODE', fromId, toId }), []);
  const unlinkNode      = useCallback((nodeId: string)     => dispatch({ type: 'UNLINK_NODE', nodeId }), []);
  const reset           = useCallback(()                   => dispatch({ type: 'RESET' }), []);

  return { graph, cycleResult, addChild, deleteNode, updateCondition, linkNode, unlinkNode, reset };
}
