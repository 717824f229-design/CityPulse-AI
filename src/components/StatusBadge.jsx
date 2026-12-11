import React from 'react';

export default function StatusBadge({ status }) {
  const getStyle = () => {
    switch (status) {
      case 'REPORTED':
      case 'ANALYZING':
        return 'bg-purple-950/80 text-purple-300 border-purple-800';
      case 'INCIDENT_IDENTIFIED':
        return 'bg-indigo-950/80 text-indigo-300 border-indigo-800';
      case 'ASSIGNED':
      case 'ACCEPTED':
        return 'bg-cyan-950/80 text-cyan-300 border-cyan-800';
      case 'IN_PROGRESS':
        return 'bg-amber-950/80 text-amber-300 border-amber-800';
      case 'BLOCKED':
        return 'bg-rose-950/80 text-rose-300 border-rose-800';
      case 'COMPLETED':
      case 'RESOLVED':
        return 'bg-emerald-950/80 text-emerald-300 border-emerald-800';
      case 'VERIFICATION_REQUIRED':
        return 'bg-yellow-950/80 text-yellow-300 border-yellow-800';
      case 'MONITORING':
        return 'bg-teal-950/80 text-teal-300 border-teal-800';
      case 'CLOSED':
        return 'bg-slate-900 text-slate-400 border-slate-700';
      default:
        return 'bg-slate-900 text-slate-300 border-slate-700';
    }
  };

  const getLabel = () => {
    return (status || 'UNKNOWN').replace(/_/g, ' ');
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider border ${getStyle()}`}>
      {getLabel()}
    </span>
  );
}
