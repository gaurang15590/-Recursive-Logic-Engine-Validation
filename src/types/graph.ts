// ─── Core data structures ─────────────────────────────────────────────────────

/**
 * A single logic node in the graph.
 *
 * We use a *normalised* (flat) store rather than a deeply-nested tree so that
 * any update — however deep — is always an O(1) map lookup. The tree shape is
 * reconstructed purely from the `children` ID arrays on each node.
 */
export interface LogicNode {
  /** Unique identifier (UUID v4) */
  id: string;
  /** The user-supplied "if …" condition text */
  condition: string;
  /**
   * Ordered list of child node IDs.
   * These are *owned* children created with the "Add Child" button.
   */
  children: string[];
  /**
   * Optional link to any other existing node.
   * This is what can introduce a cycle (e.g. A → B → A).
   */
  linkedTo: string | null;
}

/** The complete graph state held in the store */
export interface LogicGraph {
  /** Flat map: nodeId → LogicNode */
  nodes: Record<string, LogicNode>;
  /** ID of the single root node that seeds the tree */
  rootId: string;
}

// ─── Cycle-detection result ────────────────────────────────────────────────────

export interface CycleDetectionResult {
  hasCycle: boolean;
  /** All node IDs that participate in at least one cycle */
  cycleNodeIds: Set<string>;
  /** Directed edges (from → to) that are part of a cycle */
  cycleEdges: Array<[string, string]>;
}

// ─── Simulation ────────────────────────────────────────────────────────────────

export interface SimulationStep {
  nodeId: string;
  condition: string;
  depth: number;
}
