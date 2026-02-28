import React, { useMemo } from 'react';
import type { LogicGraph, SimulationStep } from '../types/graph';
import type { CycleDetectionResult } from '../utils/cycleDetection';

interface SimulatePanelProps {
  graph: LogicGraph;
  cycleResult: CycleDetectionResult;
}

/**
 * Simulates the logic flow by performing a BFS/pre-order DFS traversal of
 * the *structural* tree (children only – not linkedTo) and producing an
 * ordered list of steps the "engine" would evaluate.
 *
 * The "Simulate Logic" button is disabled while any cycle exists.
 */
const SimulatePanel: React.FC<SimulatePanelProps> = ({ graph, cycleResult }) => {
  const { hasCycle, cycleNodeIds, cycleEdges } = cycleResult;

  /**
   * Perform a pre-order DFS over the structural tree to build the simulation
   * trace. We cap at 200 steps to avoid runaway renders on huge trees.
   */
  const steps = useMemo<SimulationStep[]>(() => {
    if (hasCycle) return [];

    const result: SimulationStep[] = [];
    const MAX_STEPS = 200;

    // Iterative DFS
    const stack: Array<{ id: string; depth: number }> = [
      { id: graph.rootId, depth: 0 },
    ];
    const visited = new Set<string>();

    while (stack.length > 0 && result.length < MAX_STEPS) {
      const { id, depth } = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);

      const node = graph.nodes[id];
      if (!node) continue;

      result.push({ nodeId: id, condition: node.condition, depth });

      // Push children in reverse so left-most child is processed first
      for (let i = node.children.length - 1; i >= 0; i--) {
        const childId = node.children[i];
        if (!visited.has(childId)) {
          stack.push({ id: childId, depth: depth + 1 });
        }
      }

      // Also follow linkedTo for simulation (it's just a "then go to" step)
      if (node.linkedTo && !visited.has(node.linkedTo)) {
        stack.push({ id: node.linkedTo, depth: depth + 1 });
      }
    }

    return result;
  }, [graph, hasCycle]);

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-100">Simulation</h2>
          <p className="text-xs text-slate-400">
            Traces the evaluation order of your logic tree (pre-order DFS).
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
            hasCycle
              ? 'bg-red-900/60 text-red-300 border border-red-600'
              : 'bg-green-900/50 text-green-300 border border-green-700'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${hasCycle ? 'bg-red-400 animate-pulse' : 'bg-green-400'}`} />
          {hasCycle ? 'Cycle Detected – Simulation Disabled' : 'Logic Valid'}
        </div>
      </div>

      {/* Cycle details */}
      {hasCycle && (
        <div className="rounded-xl border border-red-700 bg-red-950/40 p-4">
          <p className="mb-2 text-sm font-semibold text-red-300">
            ⚠ The following nodes form a cycle and must be resolved:
          </p>
          <div className="mb-3 flex flex-wrap gap-2">
            {[...cycleNodeIds].map((id) => (
              <span
                key={id}
                className="rounded bg-red-800/60 px-2 py-0.5 font-mono text-xs text-red-200"
              >
                {id.slice(0, 8)}…
              </span>
            ))}
          </div>
          <p className="mb-1 text-xs font-semibold text-red-400">Cycle edges:</p>
          <div className="flex flex-col gap-1">
            {cycleEdges.map(([from, to], i) => (
              <div key={i} className="font-mono text-xs text-red-300">
                {from.slice(0, 8)}… &nbsp;→&nbsp; {to.slice(0, 8)}…
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simulation trace */}
      {!hasCycle && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/50">
          {steps.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              Add conditions to your nodes to see the simulation trace.
            </p>
          ) : (
            <div className="divide-y divide-slate-700/50">
              {steps.map((step, index) => (
                <div
                  key={step.nodeId + index}
                  className="flex items-start gap-3 px-4 py-3"
                  style={{ paddingLeft: `${step.depth * 20 + 16}px` }}
                >
                  {/* Step number */}
                  <span className="mt-0.5 shrink-0 rounded bg-slate-700 px-1.5 py-0.5 font-mono text-xs text-slate-400">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  {/* Connector */}
                  <div className="flex flex-col items-center">
                    <span className="text-xs text-slate-500">
                      {step.depth > 0 ? '↳' : '⊙'}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-900/50 px-1.5 py-0.5 text-xs font-semibold text-blue-300">
                        IF
                      </span>
                      <span
                        className={`truncate text-sm ${
                          step.condition ? 'text-slate-100' : 'italic text-slate-500'
                        }`}
                      >
                        {step.condition || '(empty condition)'}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-600">
                      {step.nodeId.slice(0, 8)}…
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SimulatePanel;
