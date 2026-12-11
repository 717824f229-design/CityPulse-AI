import React, { useEffect, useState } from 'react';
import { complaintApi } from '../../services/complaintApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { FileText, ArrowRight, Filter } from 'lucide-react';

export default function MyReportsPage({ onNavigate }) {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState('');

  useEffect(() => {
    async function loadData() {
      try {
        const data = await complaintApi.getComplaints({
          category: filterCategory || undefined
        });
        setComplaints(data || []);
      } catch (err) {
        console.error('Failed to load my reports:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [filterCategory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <FileText className="w-5 h-5 text-cyan-400" />
            <span>My Civic Reports</span>
          </h1>
          <p className="text-xs text-slate-400">
            Realtime resolution progress and status updates for your submitted civic complaints.
          </p>
        </div>

        <button
          onClick={() => onNavigate('/citizen/report')}
          className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow transition self-start sm:self-auto"
        >
          Submit New Report
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">
          Loading complaints from PostgreSQL database...
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No reports found"
          message="You have not submitted any civic complaints yet. Submit an issue to alert municipal departments."
          action={
            <button
              onClick={() => onNavigate('/citizen/report')}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-lg transition"
            >
              Report an Issue
            </button>
          }
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {complaints.map((c) => (
            <div
              key={c.id}
              onClick={() => onNavigate(`/citizen/reports/${c.id}`)}
              className="p-4 hover:bg-slate-800/40 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-cyan-400">#{c.id}</span>
                  <span className="text-xs font-semibold text-slate-200">{c.category}</span>
                  <StatusBadge status={c.status} />
                  {c.incident_priority && <PriorityBadge priority={c.incident_priority} />}
                  {c.detected_language && c.detected_language !== 'en' && (
                    <span className="px-1.5 py-0.2 bg-slate-800 text-[10px] text-slate-400 rounded uppercase font-mono">
                      {c.detected_language}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                  {c.original_text}
                </p>

                <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-1">
                  <span>{c.location_name || 'Reported Location'}</span>
                  <span>•</span>
                  <span>{new Date(c.created_at).toLocaleString()}</span>
                  {c.department_name && (
                    <>
                      <span>•</span>
                      <span className="text-indigo-400 font-semibold">{c.department_name}</span>
                    </>
                  )}
                  {c.incident_code && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-cyan-400">{c.incident_code}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <span className="text-xs text-cyan-400 font-semibold flex items-center gap-1">
                  View Timeline <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
