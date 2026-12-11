import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { analyticsApi } from '../../services/analyticsApi.js';
import { incidentApi } from '../../services/incidentApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import {
  Users,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Wrench,
  Activity,
  Layers
} from 'lucide-react';

export default function HeadDashboard({ onNavigate }) {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [anRes, incRes] = await Promise.all([
          analyticsApi.getDepartmentAnalytics(user?.department_id),
          incidentApi.getIncidents({ department_id: user?.department_id, limit: 10 })
        ]);
        setAnalytics(anRes);
        setRecentIncidents(incRes || []);
      } catch (err) {
        console.error('Failed to load department dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user]);

  const metrics = analytics?.metrics || {};
  const officerWorkload = analytics?.officerWorkload || [];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800 uppercase">
              Department Head Command Portal
            </span>
            <span className="text-xs font-semibold text-slate-300">
              • {user?.department_name || 'Department Oversight'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
            {user?.department_name || 'Department'} Operations Overview
          </h1>
          <p className="text-xs text-slate-400">
            Monitor SLA performance, officer workload capacity, recurrence patterns, and maintenance plans.
          </p>
        </div>

        <button
          onClick={() => onNavigate('/head/incidents')}
          className="px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow transition self-start sm:self-auto"
        >
          Manage Department Incidents
        </button>
      </div>

      {/* Real Department Metrics Row (Zero Fake Data) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Active Incidents</span>
          <div className="text-2xl font-bold text-indigo-400 font-mono">
            {metrics.total_incidents || '0'}
          </div>
          <span className="text-[11px] text-slate-400">{metrics.pending_incidents || '0'} pending triage</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Critical (P1) Priority</span>
          <div className="text-2xl font-bold text-red-400 font-mono">
            {metrics.p1_incidents || '0'}
          </div>
          <span className="text-[11px] text-red-300">Under 12hr SLA</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Open Work Orders</span>
          <div className="text-2xl font-bold text-amber-400 font-mono">
            {metrics.open_work_orders || '0'}
          </div>
          <span className="text-[11px] text-amber-300">{metrics.blocked_work_orders || '0'} blocked orders</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Recurring Failures</span>
          <div className="text-2xl font-bold text-rose-400 font-mono">
            {metrics.recurring_incidents || '0'}
          </div>
          <span className="text-[11px] text-rose-300">Preventive maintenance</span>
        </div>
      </div>

      {/* Middle Section: Officer Workload & Maintenance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Officer Capacity */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Officer Team Capacity</span>
            </h2>
            <button
              onClick={() => onNavigate('/head/team')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold"
            >
              Assign Incidents
            </button>
          </div>

          {officerWorkload.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
              No officers assigned to this department yet. Go to Admin to register officers.
            </div>
          ) : (
            <div className="space-y-3">
              {officerWorkload.map((off) => (
                <div key={off.id} className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-200">{off.full_name}</span>
                    <span className="text-[11px] text-slate-400 block font-mono">Officer ID #{off.id}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-amber-400 font-mono">
                      {off.active_work_orders} Active Orders
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Maintenance & Quality Stats */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>Infrastructure Maintenance</span>
            </h2>
            <button
              onClick={() => onNavigate('/head/maintenance')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold"
            >
              View Plans
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Plans</span>
              <div className="text-xl font-bold text-slate-100 font-mono">{metrics.total_maintenance || '0'}</div>
            </div>
            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Overdue Plans</span>
              <div className="text-xl font-bold text-rose-400 font-mono">{metrics.overdue_maintenance || '0'}</div>
            </div>
            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Resolved Files</span>
              <div className="text-xl font-bold text-emerald-400 font-mono">{metrics.resolved_incidents || '0'}</div>
            </div>
            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Affected Citizens</span>
              <div className="text-xl font-bold text-cyan-400 font-mono">~{metrics.affected_citizens || '0'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Department Incidents */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-indigo-400" />
          <span>Active Department Incidents</span>
        </h2>

        {recentIncidents.length === 0 ? (
          <EmptyState
            title="0 department incidents"
            message="Your department currently has 0 incidents recorded in PostgreSQL."
            icon={Building2}
          />
        ) : (
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
            {recentIncidents.map((inc) => (
              <div
                key={inc.id}
                onClick={() => onNavigate(`/head/incidents`)}
                className="p-4 hover:bg-slate-800/30 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                    <span className="text-xs font-bold text-slate-200">{inc.title}</span>
                    <PriorityBadge priority={inc.priority_level} score={inc.priority_score} />
                    <StatusBadge status={inc.status} />
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1">{inc.summary}</p>
                </div>

                <div className="text-xs text-slate-400 font-mono self-end sm:self-center">
                  Officer: <strong className="text-white">{inc.assigned_officer_name || 'Unassigned'}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
