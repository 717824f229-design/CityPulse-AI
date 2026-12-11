import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { complaintApi } from '../../services/complaintApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { PlusCircle, FileText, Clock, CheckCircle2, AlertCircle, ArrowRight, ShieldAlert } from 'lucide-react';

export default function CitizenDashboard({ onNavigate }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await complaintApi.getComplaints({ limit: 10 });
        setComplaints(data || []);
      } catch (err) {
        console.error('Failed to load citizen complaints:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const totalReports = complaints.length;
  const pendingCount = complaints.filter(c => ['REPORTED', 'ANALYZING', 'INCIDENT_IDENTIFIED'].includes(c.status)).length;
  const inProgressCount = complaints.filter(c => ['ASSIGNED', 'IN_PROGRESS'].includes(c.status)).length;
  const resolvedCount = complaints.filter(c => ['RESOLVED', 'MONITORING', 'CLOSED'].includes(c.status)).length;

  return (
    <div className="space-y-8">
      {/* Welcome banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 to-slate-900/60 border border-slate-800 p-6 rounded-2xl">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
            Welcome back, {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Track your civic reports and collaborate with municipal departments.
          </p>
        </div>
        <button
          onClick={() => onNavigate('/citizen/report')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-cyan-500/20 transition self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t('reportIssue')}</span>
        </button>
      </div>

      {/* Metrics Row (Zero Fake Data) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Total Reports Submitted</span>
          <div className="text-2xl font-bold text-slate-100 font-mono">{totalReports}</div>
          <span className="text-[11px] text-cyan-400">Logged in PostgreSQL</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Pending Triage</span>
          <div className="text-2xl font-bold text-purple-400 font-mono">{pendingCount}</div>
          <span className="text-[11px] text-purple-300">Under AI analysis</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Active / In Progress</span>
          <div className="text-2xl font-bold text-amber-400 font-mono">{inProgressCount}</div>
          <span className="text-[11px] text-amber-300">Field officer assigned</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Resolved & Verified</span>
          <div className="text-2xl font-bold text-emerald-400 font-mono">{resolvedCount}</div>
          <span className="text-[11px] text-emerald-300">Work completed</span>
        </div>
      </div>

      {/* Recent Reports List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-400" />
            <span>Recent Civic Reports</span>
          </h2>
          {complaints.length > 0 && (
            <button
              onClick={() => onNavigate('/citizen/reports')}
              className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold"
            >
              <span>View all ({totalReports})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Querying PostgreSQL database...
          </div>
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No reports submitted yet"
            message="You have not submitted any civic reports. Click below to submit your first report with photos and location."
            action={
              <button
                onClick={() => onNavigate('/citizen/report')}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-lg transition"
              >
                Report an Issue Now
              </button>
            }
          />
        ) : (
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
            {complaints.map((c) => (
              <div
                key={c.id}
                onClick={() => onNavigate(`/citizen/reports/${c.id}`)}
                className="p-4 hover:bg-slate-800/40 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-cyan-400">
                      #{c.id}
                    </span>
                    <span className="text-xs font-semibold text-slate-200">
                      {c.category}
                    </span>
                    <StatusBadge status={c.status} />
                    {c.incident_priority && (
                      <PriorityBadge priority={c.incident_priority} />
                    )}
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-1 leading-relaxed">
                    {c.original_text}
                  </p>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span>{c.location_name || 'Location recorded'}</span>
                    <span>•</span>
                    <span>{new Date(c.created_at).toLocaleDateString()}</span>
                    {c.department_name && (
                      <>
                        <span>•</span>
                        <span className="text-indigo-400">{c.department_name}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="text-xs text-cyan-400 font-semibold flex items-center gap-1">
                    Details <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
