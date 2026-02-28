# Logic Flow Mapper

A recursive **If-Then logic builder** with real-time **cycle detection**, built with React, TypeScript, and Tailwind CSS.

---

## Tech Stack

| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | React 19 + Vite | Fast HMR, minimal boilerplate |
| Language | TypeScript (strict) | Full type safety across graph structures |
| Styling | Tailwind CSS v4 | Utility-first, zero runtime overhead |
| State | `useReducer` custom hook | Predictable state transitions, easy to test |

---

## Data Structure: Normalised Graph (not nested tree)

### Why Normalised?

A deeply-nested tree would require recursive cloning on every update � `O(depth)` on every keystroke in a deeply nested node.

A **normalised flat map** (`Record<string, LogicNode>`) makes every update `O(1)`:

```typescript
interface LogicNode {
  id: string;
  condition: string;
  children: string[];      // owned child IDs (tree edges)
  linkedTo: string | null; // reference edge (can create cycles)
}

interface LogicGraph {
  nodes: Record<string, LogicNode>; // flat map
  rootId: string;
}
```

The recursive *rendering* still traverses the tree structure by following `children` IDs � but the *state* is flat. Any node can be updated in a single `{ ...state.nodes, [id]: updated }` operation regardless of depth.

---

## Cycle Detection Algorithm

### Approach: Iterative DFS with Three-Colour Marking

The algorithm follows the classic **white/grey/black** DFS colouring scheme used in Cormen et al. (CLRS):

```
WHITE = not yet visited
GREY  = currently on the active DFS stack
BLACK = fully processed
```

A **back-edge** (an edge from a GREY node to another GREY node) indicates a cycle.

### Why iterative (not recursive)?

JavaScript has a limited call stack. A deeply nested tree with hundreds of levels would cause a **stack overflow** with a recursive DFS. The iterative version uses an explicit stack array, making it safe for any depth.

### Edges checked

Both `children` (structural tree edges) and `linkedTo` (reference edges) are included in the adjacency list. This means users can introduce cycles either by linking a descendant back to an ancestor **or** by the structural tree itself (impossible in normal use, but guarded against).

### Complexity

| Metric | Value |
|--------|-------|
| Time | `O(V + E)` � each node and edge visited once |
| Space | `O(V)` � colour map + explicit DFS stack |

### Result

```typescript
interface CycleDetectionResult {
  hasCycle: boolean;
  cycleNodeIds: Set<string>;  // all nodes on at least one cycle
  cycleEdges: Array<[string, string]>;  // which directed edges form a loop
}
```

---

## Edge Case Handling

| Scenario | Behaviour |
|----------|-----------|
| Delete a node | Recursively removes all owned descendants; purges all `children` and `linkedTo` references pointing to deleted IDs |
| Delete root | Prevented � root is permanent |
| Link a node to itself | Prevented in `LINK_NODE` reducer (`fromId === toId` guard) |
| Link to a non-existent node | Dangling references are skipped during DFS and purged on next delete |
| Large trees (200+ nodes) | Simulation trace is capped at 200 steps; DFS is iterative, no stack overflow |

---

## Project Structure

```
src/
+-- types/
�   +-- graph.ts            # LogicNode, LogicGraph, CycleDetectionResult, SimulationStep
+-- utils/
�   +-- cycleDetection.ts   # Iterative DFS � detectCycles(), getCycleParticipants()
�   +-- generateId.ts       # crypto.randomUUID wrapper
+-- store/
�   +-- useGraphStore.ts    # useReducer + all graph actions + memoised cycle result
+-- components/
�   +-- NodeCard.tsx         # Recursive node renderer (React.memo)
�   +-- LinkNodeModal.tsx    # Modal to pick a link target
�   +-- SimulatePanel.tsx   # Simulation trace + cycle detail view
+-- App.tsx                 # Shell: tabs, header stats, wires store ? components
```

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Technical Documentation

- Detailed code flow, function responsibilities, and test-case mapping:
  - [docs/TECHNICAL_FLOW_DOCUMENT.md](docs/TECHNICAL_FLOW_DOCUMENT.md)

---

## How to Use

1. **Add conditions** � type an "if �" condition into any node's text field.
2. **Add children** � click `+ Child` to branch the logic (THEN path).
3. **Link to an existing node** � click `? Link` to create a reference edge to any node in the tree. This is what can cause a cycle.
4. **Watch the cycle detector** � any node participating in a loop is highlighted in red with a pulsing `? CYCLE` badge.
5. **Simulate** � switch to the "Simulate Logic" tab. If the graph is cycle-free the full evaluation trace is shown. If a cycle exists, the button is disabled and offending edges are listed.
