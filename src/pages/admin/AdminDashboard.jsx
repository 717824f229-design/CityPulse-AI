import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { analyticsApi } from '../../services/analyticsApi.js';
import EmptyState from '../../components/EmptyState.jsx';
import {
  ShieldAlert,
  Users,
  Building2,
  ListTodo,
  Wrench,
  Cpu,
  BarChart3,
  Server,
  ArrowRight
} from 'lucide-react';

export default function AdminDashboard({ onNavigate }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const res = await analyticsApi.getDashboardAnalytics();
        setData(res);
      } catch (err) {
        console.error('Failed to load admin metrics:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const metrics = data?.metrics || {};
  const categoryBreakdown = data?.categoryBreakdown || [];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800 uppercase">
              System Administrator Portal
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
            CityPulse AI Central Administration
          </h1>
          <p className="text-xs text-slate-400">
            System configuration, user role management, departmental oversight, and AI execution audits.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => onNavigate('/admin/departments')}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition"
          >
            Manage Departments
          </button>
          <button
            onClick={() => onNavigate('/admin/users')}
            className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-xl shadow transition"
          >
            Manage Users
          </button>
        </div>
      </div>

      {/* Setup Guide Banner if database has 0 departments or few users */}
      {(!metrics.total_departments || metrics.total_departments === 0 || !metrics.total_officers || metrics.total_officers === 0) && (
        <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900 to-cyan-950/80 border-2 border-indigo-700/80 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-center gap-2.5 text-indigo-300 font-bold text-base">
            <Building2 className="w-5 h-5 text-cyan-400" />
            <span>Administrator Setup Guide: Getting CityPulse AI Ready</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Follow these 3 easy steps to configure your municipal departments and workforce so citizens can report issues and get them fixed:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
            <div className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-400">Step 1</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">Departments</span>
              </div>
              <p className="text-slate-300 font-semibold">Create City Departments</p>
              <p className="text-[11px] text-slate-400">Add Water, Roads, Sanitation, Electricity, and Drainage departments.</p>
              <button
                onClick={() => onNavigate('/admin/departments')}
                className="w-full py-1.5 px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold text-[11px] transition"
              >
                Go to Departments →
              </button>
            </div>

            <div className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-400">Step 2</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800">Head</span>
              </div>
              <p className="text-slate-300 font-semibold">Assign Department Heads</p>
              <p className="text-[11px] text-slate-400">Promote users to Department Head so they receive notifications of incoming complaints.</p>
              <button
                onClick={() => onNavigate('/admin/users')}
                className="w-full py-1.5 px-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-[11px] transition"
              >
                Assign Department Heads →
              </button>
            </div>

            <div className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-400">Step 3</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">Workers</span>
              </div>
              <p className="text-slate-300 font-semibold">Assign Department Workers</p>
              <p className="text-[11px] text-slate-400">Assign users as Department Workers in each department to carry out field repairs and upload after-fix photos.</p>
              <button
                onClick={() => onNavigate('/admin/users')}
                className="w-full py-1.5 px-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold text-[11px] transition"
              >
                Assign Department Workers →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Metrics KPI Row (Zero Fake Data) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-[11px] text-slate-400">Total Users</span>
          <div className="text-xl font-bold text-slate-100 font-mono">{metrics.total_users || 0}</div>
          <span className="text-[10px] text-cyan-400">{metrics.total_citizens || 0} Citizens</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-[11px] text-slate-400">Departments</span>
          <div className="text-xl font-bold text-indigo-400 font-mono">{metrics.total_departments || 0}</div>
          <span className="text-[10px] text-indigo-300">Active municipal</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-[11px] text-slate-400">Complaints Logged</span>
          <div className="text-xl font-bold text-slate-100 font-mono">{metrics.total_complaints || 0}</div>
          <span className="text-[10px] text-slate-400">In PostgreSQL</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-[11px] text-slate-400">Total Incidents</span>
          <div className="text-xl font-bold text-amber-400 font-mono">{metrics.total_incidents || 0}</div>
          <span className="text-[10px] text-amber-300">{metrics.p1_incidents || 0} Critical P1</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-[11px] text-slate-400">Work Orders</span>
          <div className="text-xl font-bold text-emerald-400 font-mono">{metrics.total_work_orders || 0}</div>
          <span className="text-[10px] text-emerald-300">{metrics.completed_work_orders || 0} Completed</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-[11px] text-slate-400">AI Runs Logged</span>
          <div className="text-xl font-bold text-purple-400 font-mono">{metrics.total_ai_runs || 0}</div>
          <span className="text-[10px] text-purple-300">Audited in DB</span>
        </div>
      </div>

      {/* Category Breakdown & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            <span>Incidents by Civic Category</span>
          </h2>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No incidents recorded in the database yet.</p>
          ) : (
            <div className="space-y-2.5">
              {categoryBreakdown.map((cat, i) => (
                <div key={i} className="flex items-center justify-between text-xs p-2.5 bg-slate-950 rounded-xl border border-slate-800/80">
                  <span className="font-semibold text-slate-200">{cat.category}</span>
                  <span className="font-mono font-bold text-cyan-400">{cat.count} files</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>Administrative Management Hub</span>
          </h2>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              onClick={() => onNavigate('/admin/users')}
              className="p-3.5 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl text-left space-y-1 transition"
            >
              <Users className="w-4 h-4 text-cyan-400" />
              <span className="font-bold text-slate-200 block">User Directory</span>
              <span className="text-[11px] text-slate-400 block">Assign roles & departments</span>
            </button>

            <button
              onClick={() => onNavigate('/admin/departments')}
              className="p-3.5 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl text-left space-y-1 transition"
            >
              <Building2 className="w-4 h-4 text-indigo-400" />
              <span className="font-bold text-slate-200 block">Departments</span>
              <span className="text-[11px] text-slate-400 block">Create and edit departments</span>
            </button>

            <button
              onClick={() => onNavigate('/admin/infrastructure')}
              className="p-3.5 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl text-left space-y-1 transition"
            >
              <Server className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-slate-200 block">Infrastructure Assets</span>
              <span className="text-[11px] text-slate-400 block">Pipes, roads, signals</span>
            </button>

            <button
              onClick={() => onNavigate('/admin/ai-monitoring')}
              className="p-3.5 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl text-left space-y-1 transition"
            >
              <Cpu className="w-4 h-4 text-purple-400" />
              <span className="font-bold text-slate-200 block">AI Triage Runs</span>
              <span className="text-[11px] text-slate-400 block">Confidence & latency audits</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
