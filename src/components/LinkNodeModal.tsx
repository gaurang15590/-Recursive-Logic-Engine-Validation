import React, { useState } from 'react';
import type { LogicGraph } from '../types/graph';

interface LinkNodeModalProps {
  sourceNodeId: string;
  graph: LogicGraph;
  onConfirm: (targetId: string) => void;
  onCancel: () => void;
}

const LinkNodeModal: React.FC<LinkNodeModalProps> = ({
  sourceNodeId,
  graph,
  onConfirm,
  onCancel,
}) => {
  const [selectedId, setSelectedId] = useState('');

  // Exclude the source node itself from the list
  const availableNodes = Object.entries(graph.nodes).filter(
    ([id]) => id !== sourceNodeId
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-semibold text-slate-100">
          Link to Existing Node
        </h2>

        {availableNodes.length === 0 ? (
          <p className="text-sm text-slate-400">No other nodes available to link.</p>
        ) : (
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <option value="" disabled>
              Select a node…
            </option>
            {availableNodes.map(([id, node]) => (
              <option key={id} value={id}>
                {id.slice(0, 8)}… — "{node.condition || '(empty)'}"
              </option>
            ))}
          </select>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-lg bg-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-600 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => selectedId && onConfirm(selectedId)}
            disabled={!selectedId}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Confirm Link
          </button>
        </div>
      </div>
    </div>
  );
};

export default LinkNodeModal;