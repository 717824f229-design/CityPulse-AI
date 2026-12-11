import React, { useEffect, useState } from 'react';
import api from '../../services/api.js';
import EmptyState from '../../components/EmptyState.jsx';
import { ShieldCheck, Clock, User } from 'lucide-react';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await api.get('/audit-logs');
        setLogs(data || []);
      } catch (err) {
        console.error('Failed to load audit logs:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <span>System Audit Trail</span>
        </h1>
        <p className="text-xs text-slate-400">
          Immutable event logs recorded in PostgreSQL for compliance, accountability, and security audits.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying audit logs from PostgreSQL...</div>
      ) : logs.length === 0 ? (
        <EmptyState
          title="No audit logs recorded"
          message="Zero audit logs in PostgreSQL. Audit events are recorded as actions occur."
          icon={ShieldCheck}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60 font-mono text-xs">
          {logs.map((log) => (
            <div key={log.id} className="p-4 space-y-1.5 hover:bg-slate-800/30">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                    {log.action}
                  </span>
                  <span className="text-slate-400">
                    Entity: <strong className="text-slate-200">{log.entity_type} #{log.entity_id}</strong>
                  </span>
                </div>
                <span className="text-slate-400 text-[11px]">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>

              <div className="text-slate-300 font-sans text-xs">
                {log.reason ? log.reason : `Action performed by user ${log.full_name || 'System'}`}
              </div>

              {(log.old_value || log.new_value) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                  {log.old_value && (
                    <div className="p-2 bg-slate-950 rounded border border-slate-800/60 text-slate-400 overflow-x-auto">
                      <span className="text-rose-400 font-bold block mb-0.5">Old Value:</span>
                      {log.old_value}
                    </div>
                  )}
                  {log.new_value && (
                    <div className="p-2 bg-slate-950 rounded border border-slate-800/60 text-slate-300 overflow-x-auto">
                      <span className="text-emerald-400 font-bold block mb-0.5">New Value:</span>
                      {log.new_value}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
