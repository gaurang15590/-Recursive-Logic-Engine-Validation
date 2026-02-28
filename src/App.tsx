import { useState } from 'react';
import { useGraphStore } from './store/useGraphStore';
import NodeCard from './components/NodeCard';
import SimulatePanel from './components/SimulatePanel';

type Tab = 'builder' | 'simulate';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('builder');
  const {
    graph,
    cycleResult,
    addChild,
    deleteNode,
    updateCondition,
    linkNode,
    unlinkNode,
    reset,
  } = useGraphStore();

  const nodeCount = Object.keys(graph.nodes).length;
  const edgeCount = Object.values(graph.nodes).reduce(
    (acc, n) => acc + n.children.length + (n.linkedTo ? 1 : 0),
    0,
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">

      {/* ── Top navigation bar ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white text-lg font-black">
              ⟳
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-100">
                Logic Flow Mapper
              </h1>
              <p className="text-xs text-slate-500">
                Recursive If-Then Builder · Cycle Detection
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="hidden md:flex items-center gap-4 text-xs text-slate-400">
            <span>
              <span className="font-semibold text-slate-200">{nodeCount}</span> nodes
            </span>
            <span>
              <span className="font-semibold text-slate-200">{edgeCount}</span> edges
            </span>
            {cycleResult.hasCycle && (
              <span className="rounded-full bg-red-800/60 px-3 py-0.5 text-red-300 font-semibold animate-pulse">
                ⚠ Cycle Detected
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={reset}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Tab bar */}
        <div className="mx-auto flex max-w-6xl border-t border-slate-800 px-6">
          {(['builder', 'simulate'] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors capitalize ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              {tab === 'builder' ? '🌳 Logic Builder' : '▶ Simulate Logic'}
              {tab === 'simulate' && cycleResult.hasCycle && (
                <span className="ml-2 rounded-full bg-red-700 px-1.5 py-0.5 text-xs text-white">
                  !
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* ── Main content ───────────────────────────────────────────────── */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">

        {activeTab === 'builder' && (
          <div>
            {/* Legend / help */}
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <div className="flex items-start gap-2 text-xs text-slate-400">
                <span className="mt-0.5 text-green-400 font-bold">+ Child</span>
                <span>– adds a structural child branch (THEN path)</span>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-400">
                <span className="mt-0.5 text-yellow-400 font-bold">↳ Link</span>
                <span>– creates a reference edge to any existing node (may introduce cycles)</span>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-400">
                <span className="mt-0.5 text-red-400 font-bold animate-pulse">⚠ CYCLE</span>
                <span>– node is part of a loop; resolve it to enable simulation</span>
              </div>
            </div>

            {/* Tree */}
            <NodeCard
              nodeId={graph.rootId}
              graph={graph}
              cycleResult={cycleResult}
              depth={0}
              onAddChild={addChild}
              onDeleteNode={deleteNode}
              onUpdateCondition={updateCondition}
              onLinkNode={linkNode}
              onUnlinkNode={unlinkNode}
            />
          </div>
        )}

        {activeTab === 'simulate' && (
          <SimulatePanel graph={graph} cycleResult={cycleResult} />
        )}
      </main>

      {/* ── Footer ─────────────────────────────────────────────────────── */}
      <footer className="border-t border-slate-800 py-4 text-center text-xs text-slate-600">
        Logic Flow Mapper · DFS Cycle Detection · Normalised Graph State
      </footer>
    </div>
  );
}

export default App;
