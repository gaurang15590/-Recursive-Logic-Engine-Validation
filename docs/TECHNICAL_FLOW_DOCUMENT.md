# Logic Flow Mapper – Technical Flow & Test Documentation

This document explains how the application works from UI action → state update → validation → simulation, and lists what each function is used for.

## 1) Application Goal

The app lets users build recursive If-Then logic as nodes.

- Each node has a condition (`IF ...`).
- Each node can create structural children (`THEN` branch).
- Each node can also link to any existing node.
- The system continuously validates for cycles (logic loops).
- Simulation is enabled only when no cycle exists.

---

## 2) Data Model (TypeScript)

Source: `src/types/graph.ts`

### `LogicNode`

- `id: string` → unique node id.
- `condition: string` → user input condition text.
- `children: string[]` → owned child node IDs (tree edges).
- `linkedTo: string | null` → optional reference edge to another existing node.

### `LogicGraph`

- `nodes: Record<string, LogicNode>` → normalized map of all nodes.
- `rootId: string` → immutable root node id.

### Why normalized structure is used

Instead of deeply nested objects, all nodes are stored in one map.

Benefits:
- Fast updates even for deep trees.
- Easier deletion/purge logic.
- Simple cycle detection over graph edges.

---

## 3) End-to-End Code Flow

### High-level flow

1. User interacts with UI (`NodeCard`, `LinkNodeModal`, tabs in `App.tsx`).
2. UI calls store actions from `useGraphStore`.
3. Reducer updates graph state (`ADD_CHILD`, `DELETE_NODE`, etc.).
4. `detectCycles(graph)` runs via `useMemo` whenever graph changes.
5. UI reads `cycleResult` and:
   - highlights cycle nodes,
   - shows cycle edge details,
   - disables simulation when `hasCycle = true`.

### Render flow

- `App.tsx` is the shell and state wiring layer.
- Builder tab renders root `NodeCard`.
- `NodeCard` recursively renders child `NodeCard` components.
- Simulate tab renders `SimulatePanel`.

---

## 4) Function-by-Function Usage

## A) Store and state management (`src/store/useGraphStore.ts`)

### Internal helper functions

- `makeNode(id)`
  - Creates a new empty node object.

- `collectDescendants(nodes, nodeId, acc)`
  - Recursively gathers all descendant IDs of a node (children only).
  - Used before deletion to remove full subtree.

- `purgeReferences(nodes, deletedIds)`
  - Removes deleted IDs from remaining nodes' `children` arrays.
  - Clears `linkedTo` if it points to deleted node.

- `createInitialGraph()`
  - Creates the root node and initial graph state.

### Reducer actions

- `ADD_CHILD(parentId)`
  - Generates child id and appends child to parent `children`.

- `DELETE_NODE(nodeId)`
  - Root deletion is blocked.
  - Deletes target + descendants.
  - Purges all stale references in graph.

- `UPDATE_CONDITION(nodeId, condition)`
  - Updates condition text for one node.

- `LINK_NODE(fromId, toId)`
  - Adds reference edge from one node to another.
  - Self-link guard (`fromId === toId`) is blocked.

- `UNLINK_NODE(nodeId)`
  - Clears `linkedTo`.

- `RESET`
  - Recreates graph to a single root.

### Public hook API

- `useGraphStore()` returns:
  - `graph`
  - `cycleResult`
  - `addChild`, `deleteNode`, `updateCondition`, `linkNode`, `unlinkNode`, `reset`

Important behavior:
- `cycleResult` is recalculated with `useMemo(() => detectCycles(graph), [graph])`.

---

## B) Cycle detection engine (`src/utils/cycleDetection.ts`)

### `detectCycles(graph)`

Uses iterative DFS with 3-color marking:

- `WHITE` (0): not visited
- `GRAY` (1): in current DFS path
- `BLACK` (2): finished

Cycle rule:
- If current node sees an edge to `GRAY` node, it found a back-edge and therefore a cycle.

Implementation details:
- Neighbors include both:
  - all `children`
  - `linkedTo` (if valid)
- Runs DFS for every node to cover disconnected components.
- Tracks:
  - `hasCycle`
  - `cycleNodeIds` (all participants)
  - `cycleEdges` (offending directed edges)

Complexity:
- Time: `O(V + E)`
- Space: `O(V)`

### `getCycleParticipants(graph)`

- Convenience wrapper returning only `cycleNodeIds`.

---

## C) UI components

### `App.tsx`

- Creates global shell (header, stats, tabs, reset).
- Wires store actions to components.
- Shows cycle status in header.
- Chooses Builder vs Simulate view.

### `NodeCard.tsx`

Main recursive renderer.

Responsibilities:
- Shows node identity and condition input.
- Triggers add child, delete, link, unlink actions.
- Highlights cycle nodes in red.
- Displays linked target badge and cycle warning for link edge.
- Recursively renders all `children` as nested `NodeCard`.

Why recursion is safe here:
- Recursion follows only `children` (tree edges).
- `linkedTo` is shown as badge, not recursively rendered.

### `LinkNodeModal.tsx`

- Lists all existing nodes except current source node.
- Returns chosen target id via `onConfirm(targetId)`.

### `SimulatePanel.tsx`

- If cycle exists:
  - simulation trace is hidden,
  - cycle details are shown.
- If graph is valid:
  - performs iterative pre-order DFS,
  - builds ordered `SimulationStep[]`.
- Traversal includes both children and `linkedTo`.
- Hard cap of 200 steps avoids runaway UI rendering.

---

## 5) Test Cases and What They Verify

## A) Store behavior tests

Source: `src/store/useGraphStore.test.ts`

### Add child
- `TC-S01` add one child under parent.
- `TC-S02` add two distinct children.
- `TC-S03` deep nesting (grandchild creation).

### Delete logic
- `TC-S04` delete node removes subtree.
- `TC-S05` deleting root is no-op.
- `TC-S06` delete purges stale `linkedTo` and child refs.

### Link / unlink
- `TC-S07` link sets `linkedTo`.
- `TC-S08` self-link is no-op.
- `TC-S09` unlink clears `linkedTo`.

### Store + cycle integration
- `TC-I01` normal tree has no cycle.
- `TC-I02` link creates cycle and detector catches it.
- `TC-I03` unlink removes cycle.
- `TC-I04` deleting back-edge node removes cycle.

## B) Cycle engine tests

Source: `src/utils/cycleDetection.test.ts`

### No-cycle scenarios
- `TC-01` single root.
- `TC-02` linear chain.
- `TC-03` balanced tree.
- `TC-04` forward link without loop.

### Cycle scenarios
- `TC-05` self-loop.
- `TC-06` two-node loop.
- `TC-07` three-node loop (all flagged).
- `TC-08` deep back-edge to ancestor.
- `TC-09` disconnected component cycle.
- `TC-10` cycle through children-only edges.

### Utility and edge resilience
- `TC-11` participants empty for clean graph.
- `TC-12` returns only actual cycle members.
- `TC-13` dangling link does not crash.
- `TC-14` empty graph does not crash.
- `TC-15` 500-node chain no stack overflow.
- `TC-16` 500-node cycle still detected safely.

---

## 6) How to Understand the App Quickly (for evaluator/interviewer)

Recommended reading order:

1. `src/types/graph.ts` (data model)
2. `src/store/useGraphStore.ts` (state transitions)
3. `src/utils/cycleDetection.ts` (validation algorithm)
4. `src/components/NodeCard.tsx` (recursive UI)
5. `src/components/SimulatePanel.tsx` (execution trace and blocking rules)
6. Test files for behavior proof.

Demo scenario to explain in interview:

1. Create A → B → C through `+ Child`.
2. Link C → A.
3. Show red cycle markers + disabled simulation.
4. Unlink C.
5. Show cycle gone + simulation enabled.

---

## 7) Notes for Assessment Deliverables

For submission quality:
- Keep this document in repo (`docs/TECHNICAL_FLOW_DOCUMENT.md`).
- Reference it from README.
- Add deployed demo URL and repository URL in README final section.
- Keep commit history clean: one commit for docs, one for app logic, one for tests (if needed).
