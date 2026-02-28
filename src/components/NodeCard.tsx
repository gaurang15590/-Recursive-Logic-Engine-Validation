import React, { useState, memo } from 'react';
import type { LogicGraph } from '../types/graph';
import type { CycleDetectionResult } from '../utils/cycleDetection';
import LinkNodeModal from './LinkNodeModal';

interface NodeCardProps {
  nodeId: string;
  graph: LogicGraph;
  cycleResult: CycleDetectionResult;
  depth: number;
  onAddChild:        (parentId: string) => void;
  onDeleteNode:      (nodeId: string)   => void;
  onUpdateCondition: (nodeId: string, condition: string) => void;
  onLinkNode:        (fromId: string, toId: string) => void;
  onUnlinkNode:      (nodeId: string)   => void;
}

/**
 * NodeCard renders a single logic node and *recursively* renders its children.
 *
 * The recursion terminates naturally because:
 *  – Every child ID in node.children is a distinct node.
 *  – Structural (owned-child) edges form a proper tree — no cycles there.
 *  – Only `linkedTo` can introduce a cycle, which is rendered as a badge
 *    rather than full recursion, preventing an infinite render loop.
 */
const NodeCard: React.FC<NodeCardProps> = memo(({
  nodeId,
  graph,
  cycleResult,
  depth,
  onAddChild,
  onDeleteNode,
  onUpdateCondition,
  onLinkNode,
  onUnlinkNode,
}) => {
  const [showLinkModal, setShowLinkModal] = useState(false);

  const node = graph.nodes[nodeId];
  if (!node) return null;

  const isRoot        = nodeId === graph.rootId;
  const isCycleNode   = cycleResult.cycleNodeIds.has(nodeId);
  const linkedNode    = node.linkedTo ? graph.nodes[node.linkedTo] : null;
  const linkedIsCycle = node.linkedTo ? cycleResult.cycleNodeIds.has(nodeId) && cycleResult.cycleEdges.some(([f, t]) => f === nodeId && t === node.linkedTo) : false;

  // Depth-based left-border colour (cycles to 5 colours)
  const depthColors = [
    'border-l-blue-500',
    'border-l-purple-500',
    'border-l-teal-500',
    'border-l-orange-500',
    'border-l-pink-500',
  ] as const;
  const depthColor = depthColors[depth % depthColors.length];

  const cardBase =
    'relative rounded-xl border border-slate-700 bg-slate-800 p-4 shadow-md transition-all';
  const cardClass = isCycleNode
    ? `${cardBase} border-red-500 bg-red-950/40 ring-2 ring-red-500/60`
    : `${cardBase} border-l-4 ${depthColor}`;

  return (
    <div className="flex flex-col gap-3">
      {/* ── Node card ─────────────────────────────────────── */}
      <div className={cardClass}>
        {/* Header row */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 rounded bg-slate-700 px-2 py-0.5 font-mono text-xs text-slate-300">
              {isRoot ? 'ROOT' : `D${depth}`}
            </span>
            <span className="truncate font-mono text-xs text-slate-500">
              {nodeId.slice(0, 8)}…
            </span>
            {isCycleNode && (
              <span className="shrink-0 rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white animate-pulse">
                ⚠ CYCLE
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex shrink-0 items-center gap-1">
            {/* Add Child */}
            <button
              title="Add child node"
              onClick={() => onAddChild(nodeId)}
              className="rounded-lg bg-slate-700 px-2 py-1 text-xs text-green-400 hover:bg-green-700 hover:text-white transition-colors"
            >
              + Child
            </button>

            {/* Link node */}
            {node.linkedTo ? (
              <button
                title="Remove link"
                onClick={() => onUnlinkNode(nodeId)}
                className={`rounded-lg px-2 py-1 text-xs transition-colors ${
                  linkedIsCycle
                    ? 'bg-red-700 text-white hover:bg-red-600'
                    : 'bg-yellow-700/60 text-yellow-300 hover:bg-yellow-700'
                }`}
              >
                ↳ Unlink
              </button>
            ) : (
              <button
                title="Link to existing node"
                onClick={() => setShowLinkModal(true)}
                className="rounded-lg bg-slate-700 px-2 py-1 text-xs text-yellow-400 hover:bg-yellow-700 hover:text-white transition-colors"
              >
                ↳ Link
              </button>
            )}

            {/* Delete */}
            {!isRoot && (
              <button
                title="Delete node and its subtree"
                onClick={() => onDeleteNode(nodeId)}
                className="rounded-lg bg-slate-700 px-2 py-1 text-xs text-red-400 hover:bg-red-700 hover:text-white transition-colors"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Condition input */}
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded bg-blue-900/50 px-2 py-1 text-xs font-semibold text-blue-300">
            IF
          </span>
          <input
            type="text"
            value={node.condition}
            onChange={(e) => onUpdateCondition(nodeId, e.target.value)}
            placeholder="Enter condition…  e.g. user.age > 18"
            className="flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        {/* Linked-to badge */}
        {linkedNode && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
              linkedIsCycle
                ? 'bg-red-900/60 text-red-300 border border-red-600'
                : 'bg-yellow-900/40 text-yellow-300 border border-yellow-700/50'
            }`}
          >
            <span className="font-semibold">↳ THEN (linked):</span>
            <span className="font-mono">{node.linkedTo?.slice(0, 8)}…</span>
            <span className="text-slate-400">
              "{linkedNode.condition || '(empty)'}"
            </span>
            {linkedIsCycle && (
              <span className="ml-auto font-bold text-red-400">LOOP DETECTED</span>
            )}
          </div>
        )}
      </div>

      {/* ── Children (recursive) ──────────────────────────── */}
      {node.children.length > 0 && (
        <div className="ml-6 flex flex-col gap-3 border-l-2 border-slate-700 pl-4">
          {/* THEN label above children block */}
          <div className="flex items-center gap-2">
            <span className="rounded bg-green-900/50 px-2 py-0.5 text-xs font-semibold text-green-400">
              THEN
            </span>
            <div className="h-px flex-1 bg-slate-700" />
          </div>

          {node.children.map((childId) => (
            <NodeCard
              key={childId}
              nodeId={childId}
              graph={graph}
              cycleResult={cycleResult}
              depth={depth + 1}
              onAddChild={onAddChild}
              onDeleteNode={onDeleteNode}
              onUpdateCondition={onUpdateCondition}
              onLinkNode={onLinkNode}
              onUnlinkNode={onUnlinkNode}
            />
          ))}
        </div>
      )}

      {/* ── Link node modal ───────────────────────────────── */}
      {showLinkModal && (
        <LinkNodeModal
          sourceNodeId={nodeId}
          graph={graph}
          onConfirm={(targetId: string) => {
            onLinkNode(nodeId, targetId);
            setShowLinkModal(false);
          }}
          onCancel={() => setShowLinkModal(false)}
        />
      )}
    </div>
  );
});

NodeCard.displayName = 'NodeCard';
export default NodeCard;
