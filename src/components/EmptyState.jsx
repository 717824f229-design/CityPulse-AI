import React from 'react';
import { Inbox, AlertCircle } from 'lucide-react';

export default function EmptyState({ title = 'No records found', message = 'No data is currently available in the database.', action = null, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-dashed border-slate-800 bg-slate-900/30">
      <div className="p-3 bg-slate-800/80 rounded-full text-slate-400 mb-4 ring-1 ring-slate-700">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-base font-semibold text-slate-200 mb-1">{title}</h3>
      <p className="text-sm text-slate-400 max-w-sm mb-6">{message}</p>
      {action && <div>{action}</div>}
    </div>
  );
}
