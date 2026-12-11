import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { analyticsApi } from '../services/analyticsApi.js';
import {
  Activity,
  ArrowRight,
  ShieldCheck,
  Zap,
  MapPin,
  Clock,
  Layers,
  Wrench,
  CheckCircle2,
  Building2,
  AlertTriangle
} from 'lucide-react';

export default function LandingPage({ onNavigate }) {
  const { user, getDashboardPath } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    async function loadStats() {
      try {
        const data = await analyticsApi.getDashboardAnalytics();
        setStats(data?.metrics || null);
      } catch (err) {
        console.warn('Could not load landing stats:', err);
      }
    }
    loadStats();
  }, []);

  return (
    <div className="space-y-16 py-6">
      {/* Hero Section */}
      <section className="text-center max-w-4xl mx-auto space-y-6 pt-8 pb-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/80 text-cyan-400 text-xs font-semibold uppercase tracking-wider">
          <Activity className="w-3.5 h-3.5 animate-pulse" />
          Real-Time Civic Issue Resolution
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-100 tracking-tight leading-tight">
          Intelligent Municipal Governance &{' '}
          <span className="bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
            Rapid Resolution
          </span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
          From citizen report to AI-assisted triage, historical investigation, recurrence prevention, and cross-department field execution.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          {user ? (
            <button
              onClick={() => onNavigate(getDashboardPath(user.role))}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition"
            >
              <span>Go to {user.role.replace('_', ' ')} Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                onClick={() => onNavigate('/register')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition"
              >
                <span>Report an Issue (Citizen Sign Up)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('/login')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <span>Officer / Admin Portal</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Real Live Database Metrics (Zero Fake Stats) */}
      <section className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Live Municipal Database Metrics
            </h2>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">Source: PostgreSQL</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-1">
            <span className="text-xs text-slate-400">Total Civic Reports</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-100 font-mono">
              {stats ? stats.total_complaints : '0'}
            </div>
            <span className="text-[11px] text-cyan-400">Citizen submissions</span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-1">
            <span className="text-xs text-slate-400">Active Incidents</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-indigo-400 font-mono">
              {stats ? (parseInt(stats.pending_incidents || 0, 10) + parseInt(stats.in_progress_incidents || 0, 10)) : '0'}
            </div>
            <span className="text-[11px] text-indigo-300">Under investigation</span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-1">
            <span className="text-xs text-slate-400">Resolved & Verified</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400 font-mono">
              {stats ? stats.resolved_incidents : '0'}
            </div>
            <span className="text-[11px] text-emerald-300">Field work completed</span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-1">
            <span className="text-xs text-slate-400">Recurrence Alerts</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-400 font-mono">
              {stats ? stats.recurring_incidents : '0'}
            </div>
            <span className="text-[11px] text-amber-300">Preventive maintenance</span>
          </div>
        </div>
      </section>

      {/* Core Workflow Pillars */}
      <section className="max-w-6xl mx-auto space-y-8 pt-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-100">
            End-to-End Civic Architecture
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            A deterministic, auditable system connecting citizens, field officers, and department heads without simulated delays.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-950 border border-cyan-800 text-cyan-400 flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-100">AI Triage & Multilingual NLP</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Accepts complaints in English, Tamil, Hindi, Telugu, Kannada, and Malayalam. Automatically extracts entities, categories, and severity.
            </p>
          </div>

          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-blue-950 border border-blue-800 text-blue-400 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-100">Cross-Department Coordination</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              When a water main breaks, Water isolates the leak, Roads inspects pavement damage, and Traffic routes detours with customized alerts.
            </p>
          </div>

          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-amber-950 border border-amber-800 text-amber-400 flex items-center justify-center">
              <Wrench className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-100">Recurrence & Maintenance</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Tracks historical repairs and calculates duration. Flags temporary ineffective patches and triggers preventive asset maintenance.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
