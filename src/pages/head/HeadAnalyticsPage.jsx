import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { analyticsApi } from '../../services/analyticsApi.js';
import { BarChart3, TrendingUp, AlertTriangle, Users, CheckCircle2, Clock } from 'lucide-react';

export default function HeadAnalyticsPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await analyticsApi.getDepartmentAnalytics(user?.department_id);
        setData(res);
      } catch (err) {
        console.error('Failed to load department analytics:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user]);

  const metrics = data?.metrics || {};
  const officerWorkload = data?.officerWorkload || [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-cyan-400" />
          <span>Department Performance Analytics</span>
        </h1>
        <p className="text-xs text-slate-400">
          Audited database metrics retrieved directly from PostgreSQL for {user?.department_name || 'department'}.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Executing aggregation queries on PostgreSQL...</div>
      ) : (
        <div className="space-y-6">
          {/* Main KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Total Incidents Recorded</span>
              <div className="text-3xl font-bold text-slate-100 font-mono">{metrics.total_incidents || 0}</div>
              <span className="text-[11px] text-cyan-400">Verified department files</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Resolved & Closed</span>
              <div className="text-3xl font-bold text-emerald-400 font-mono">{metrics.resolved_incidents || 0}</div>
              <span className="text-[11px] text-emerald-300">Field work completed</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">SLA Violations / Critical</span>
              <div className="text-3xl font-bold text-red-400 font-mono">{metrics.p1_incidents || 0}</div>
              <span className="text-[11px] text-red-300">P1 urgent priorities</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Active Field Officers</span>
              <div className="text-3xl font-bold text-indigo-400 font-mono">{metrics.officer_count || 0}</div>
              <span className="text-[11px] text-indigo-300">Assigned capacity</span>
            </div>
          </div>

          {/* Workload Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Officer Workload Distribution</span>
            </h2>

            {officerWorkload.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No officers currently registered in this department.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Officer ID</th>
                      <th className="py-2.5 px-3">Full Name</th>
                      <th className="py-2.5 px-3 text-right">Active Work Orders</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {officerWorkload.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 px-3 font-mono text-cyan-400">#{o.id}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-200">{o.full_name}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-400">
                          {o.active_work_orders}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
