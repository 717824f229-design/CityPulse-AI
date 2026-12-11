import React from 'react';

export default function PriorityBadge({ priority, score }) {
  const getStyle = () => {
    switch (priority) {
      case 'P1':
        return 'bg-red-950/90 text-red-300 border-red-700 ring-1 ring-red-500/30';
      case 'P2':
        return 'bg-amber-950/80 text-amber-300 border-amber-700';
      case 'P3':
        return 'bg-blue-950/80 text-blue-300 border-blue-700';
      case 'P4':
      default:
        return 'bg-slate-900 text-slate-300 border-slate-700';
    }
  };

  const getLabel = () => {
    switch (priority) {
      case 'P1':
        return 'P1 • Critical';
      case 'P2':
        return 'P2 • High';
      case 'P3':
        return 'P3 • Medium';
      case 'P4':
        return 'P4 • Low';
      default:
        return priority || 'P3';
    }
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider border ${getStyle()}`}>
      <span>{getLabel()}</span>
      {score !== undefined && score !== null && (
        <span className="text-[10px] px-1 py-0.2 bg-black/40 rounded font-mono">
          {score}
        </span>
      )}
    </span>
  );
}
