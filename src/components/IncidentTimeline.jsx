import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';

export default function IncidentTimeline({ history = [] }) {
  if (!history || history.length === 0) {
    return (
      <div className="text-sm text-slate-500 py-4 italic">
        No status history recorded yet.
      </div>
    );
  }

  return (
    <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
      {history.map((item, idx) => (
        <div key={item.id || idx} className="relative group">
          <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-slate-900 border-2 border-cyan-500 group-hover:scale-110 transition-transform" />
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <StatusBadge status={item.new_status} />
                <span className="text-xs font-semibold text-slate-300">
                  {item.action_type.replace(/_/g, ' ')}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {new Date(item.created_at).toLocaleString()}
              </span>
            </div>
            {item.notes && (
              <p className="text-xs text-slate-300 leading-relaxed pt-1">
                {item.notes}
              </p>
            )}
            <div className="text-[11px] text-slate-400 flex items-center gap-2 pt-1 border-t border-slate-800/60">
              <span>Actor: {item.actor_name || 'System Engine'}</span>
              {item.actor_role && (
                <span className="px-1.5 py-0.2 bg-slate-800 rounded text-[10px] text-slate-300 font-mono">
                  {item.actor_role}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
