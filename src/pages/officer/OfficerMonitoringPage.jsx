import React, { useEffect, useState } from 'react';
import { incidentApi } from '../../services/incidentApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { ShieldCheck, ArrowRight, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function OfficerMonitoringPage({ onNavigate }) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadMonitoring = async () => {
    try {
      // Fetch incidents that are in MONITORING or RESOLVED status
      const res = await incidentApi.getIncidents({ status: 'MONITORING' });
      setIncidents(res || []);
    } catch (err) {
      console.error('Failed to load monitoring incidents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMonitoring();
  }, []);

  const handleRecordObservation = async (incidentId, recurrenceObserved) => {
    const obs = prompt(
      recurrenceObserved
        ? 'Enter details of recurring failure observed:'
        : 'Enter field verification observation notes (e.g. site clear, zero leakage observed):'
    );
    if (!obs) return;

    try {
      // Get incident detail to find active checkpoint
      const full = await incidentApi.getIncidentById(incidentId);
      const activeCheckpoint = full.monitoring?.find(m => m.status === 'SCHEDULED') || full.monitoring?.[0];
      if (!activeCheckpoint) {
        alert('No scheduled checkpoint found.');
        return;
      }

      await incidentApi.recordMonitoring(incidentId, {
        checkpoint_id: activeCheckpoint.id,
        recurrence_observed: recurrenceObserved,
        observations: obs
      });
      alert('Monitoring record saved.');
      await loadMonitoring();
    } catch (err) {
      alert(err.message || 'Error recording observation.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-teal-400" />
          <span>Active Post-Resolution Monitoring</span>
        </h1>
        <p className="text-xs text-slate-400">
          Day 1, 7, and 30 quality audits to prevent recurrence before closing civic incident files.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying monitoring records...</div>
      ) : incidents.length === 0 ? (
        <EmptyState
          title="No incidents currently under monitoring"
          message="Once an officer completes repair and verification is approved, incidents enter the 30-day monitoring cycle."
          icon={ShieldCheck}
        />
      ) : (
        <div className="space-y-4">
          {incidents.map((inc) => (
            <div key={inc.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                    <span className="text-xs font-bold text-slate-200">{inc.title}</span>
                    <StatusBadge status={inc.status} />
                  </div>
                  <span className="text-xs text-slate-400 block">{inc.location_name}</span>
                </div>

                <button
                  onClick={() => onNavigate(`/officer/incidents/${inc.id}`)}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 self-start sm:self-auto"
                >
                  Incident File <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-300">
                  <span>Resolved on: <strong className="text-white">{inc.resolved_at ? new Date(inc.resolved_at).toLocaleDateString() : 'Recent'}</strong></span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRecordObservation(inc.id, false)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Pass Checkpoint Audit</span>
                  </button>
                  <button
                    onClick={() => handleRecordObservation(inc.id, true)}
                    className="px-3 py-1.5 bg-rose-950 border border-rose-800 text-rose-300 hover:bg-rose-900 rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Report Recurrence Failure</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
