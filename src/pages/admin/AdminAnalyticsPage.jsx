import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../../services/analyticsApi.js';
import LeafletMap from '../../components/LeafletMap.jsx';
import { BarChart3, TrendingUp, Users, AlertTriangle, Layers, Building2, Server } from 'lucide-react';

export default function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [dashRes, hotRes] = await Promise.all([
          analyticsApi.getDashboardAnalytics(),
          analyticsApi.getHotspots()
        ]);
        setData(dashRes);
        setHotspots(hotRes || []);
      } catch (err) {
        console.error('Failed to load admin analytics:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const metrics = data?.metrics || {};
  const categoryBreakdown = data?.categoryBreakdown || [];
  const priorityBreakdown = data?.priorityBreakdown || [];
  const statusBreakdown = data?.statusBreakdown || [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-cyan-400" />
          <span>System-Wide Civic Analytics</span>
        </h1>
        <p className="text-xs text-slate-400">
          Computed statistics, inter-departmental distribution, and geographic incident density in PostgreSQL.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying database analytics...</div>
      ) : (
        <div className="space-y-6">
          {/* Top Level Counts */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Complaints Logged</span>
              <div className="text-3xl font-bold text-slate-100 font-mono">{metrics.total_complaints || 0}</div>
              <span className="text-[11px] text-cyan-400">Citizen submissions</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Total Unique Incidents</span>
              <div className="text-3xl font-bold text-indigo-400 font-mono">{metrics.total_incidents || 0}</div>
              <span className="text-[11px] text-indigo-300">Triage deduplicated</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Recurring Civic Failures</span>
              <div className="text-3xl font-bold text-rose-400 font-mono">{metrics.recurring_incidents || 0}</div>
              <span className="text-[11px] text-rose-300">Chronic hotspots</span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400">Estimated Citizens Impacted</span>
              <div className="text-3xl font-bold text-cyan-400 font-mono">~{metrics.total_affected_citizens || 0}</div>
              <span className="text-[11px] text-slate-400">Spatial radius model</span>
            </div>
          </div>

          {/* Breakdown Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* By Priority */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Distribution by Priority
              </h3>
              {priorityBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No incidents recorded.</p>
              ) : (
                <div className="space-y-2">
                  {priorityBreakdown.map((p, i) => (
                    <div key={i} className="flex items-center justify-between text-xs p-2 bg-slate-950 rounded-lg">
                      <span className="font-semibold text-slate-300">{p.priority_level}</span>
                      <span className="font-mono font-bold text-cyan-400">{p.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* By Category */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Distribution by Category
              </h3>
              {categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No incidents recorded.</p>
              ) : (
                <div className="space-y-2">
                  {categoryBreakdown.map((c, i) => (
                    <div key={i} className="flex items-center justify-between text-xs p-2 bg-slate-950 rounded-lg">
                      <span className="font-semibold text-slate-300 truncate max-w-[180px]">{c.category}</span>
                      <span className="font-mono font-bold text-indigo-400">{c.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* By Status */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Workflow State Distribution
              </h3>
              {statusBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No incidents recorded.</p>
              ) : (
                <div className="space-y-2">
                  {statusBreakdown.map((s, i) => (
                    <div key={i} className="flex items-center justify-between text-xs p-2 bg-slate-950 rounded-lg">
                      <span className="font-semibold text-slate-300">{s.status}</span>
                      <span className="font-mono font-bold text-emerald-400">{s.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Hotspots Map */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Spatial Recurrence Clusters</span>
            </h2>
            <LeafletMap height="360px" />
          </div>
        </div>
      )}
    </div>
  );
}
