import React, { useEffect, useState } from 'react';
import api from '../../services/api.js';
import EmptyState from '../../components/EmptyState.jsx';
import { Cpu, CheckCircle2, AlertTriangle, Clock, Zap } from 'lucide-react';

export default function AdminAiMonitoringPage() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await api.get('/audit-logs/ai-runs');
        setRuns(data || []);
      } catch (err) {
        console.error('Failed to load AI runs:', err);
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
          <Cpu className="w-5 h-5 text-purple-400" />
          <span>AI Triage Execution Logs & Observability</span>
        </h1>
        <p className="text-xs text-slate-400">
          Audited AI reasoning runs, NLP classification confidence, and inference latency stored in PostgreSQL.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying AI telemetry from PostgreSQL...</div>
      ) : runs.length === 0 ? (
        <EmptyState
          title="No AI runs logged yet"
          message="AI triage runs are logged each time a citizen submits a civic complaint."
          icon={Cpu}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60 font-mono text-xs">
          {runs.map((run) => (
            <div key={run.id} className="p-4 space-y-2 hover:bg-slate-800/30">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-purple-400">{run.agent_name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-950 border border-slate-800 text-slate-300">
                    {run.model}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    run.status === 'SUCCESS' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-amber-950 text-amber-300 border border-amber-800'
                  }`}>
                    {run.status}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                  <span>Latency: <strong className="text-cyan-400">{run.latency_ms}ms</strong></span>
                  <span>•</span>
                  <span>Confidence: <strong className="text-white">{Math.round((run.confidence || 0.8) * 100)}%</strong></span>
                  <span>•</span>
                  <span>{new Date(run.created_at).toLocaleTimeString()}</span>
                </div>
              </div>

              <div className="text-slate-300 font-sans text-xs">
                <strong>Input Reference:</strong> {run.input_reference}
              </div>

              {run.error && (
                <div className="p-2 bg-red-950/40 border border-red-800/80 rounded text-red-300 text-[11px]">
                  <strong>Provider Fallback Notice:</strong> {run.error}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
