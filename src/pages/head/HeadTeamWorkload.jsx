import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { userApi } from '../../services/userApi.js';
import { incidentApi } from '../../services/incidentApi.js';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import { Users, UserCheck, ArrowRight } from 'lucide-react';

export default function HeadTeamWorkload({ onNavigate }) {
  const { user } = useAuth();
  const [officers, setOfficers] = useState([]);
  const [unassignedIncidents, setUnassignedIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Assignment Modal
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadData = async () => {
    try {
      const [uRes, incRes] = await Promise.all([
        userApi.getUsers({ role: 'OFFICER', department_id: user?.department_id }),
        incidentApi.getIncidents({ department_id: user?.department_id, status: 'INCIDENT_IDENTIFIED' })
      ]);
      setOfficers(uRes || []);
      setUnassignedIncidents(incRes || []);
    } catch (err) {
      console.error('Failed to load team data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedIncident || !selectedOfficerId) return;

    setAssigning(true);
    try {
      await incidentApi.assignOfficer(selectedIncident.id, parseInt(selectedOfficerId, 10));
      setSelectedIncident(null);
      await loadData();
      alert('Officer assigned successfully.');
    } catch (err) {
      alert(err.message || 'Failed to assign officer.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <Users className="w-5 h-5 text-cyan-400" />
          <span>Team Capacity & Incident Assignment</span>
        </h1>
        <p className="text-xs text-slate-400">
          Manage officer workloads and dispatch unassigned civic incidents in {user?.department_name || 'department'}.
        </p>
      </div>

      {/* Unassigned Incidents Waiting for Assignment */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-amber-400" />
          <span>Unassigned Incident Queue ({unassignedIncidents.length})</span>
        </h2>

        {unassignedIncidents.length === 0 ? (
          <div className="p-4 bg-slate-900/40 border border-slate-800 rounded-xl text-xs text-slate-400 text-center">
            Zero unassigned incidents waiting in queue.
          </div>
        ) : (
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
            {unassignedIncidents.map((inc) => (
              <div key={inc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                    <PriorityBadge priority={inc.priority_level} score={inc.priority_score} />
                    <StatusBadge status={inc.status} />
                  </div>
                  <h4 className="text-xs font-bold text-slate-200">{inc.title}</h4>
                  <p className="text-xs text-slate-400">{inc.location_name}</p>
                </div>

                <button
                  onClick={() => {
                    setSelectedIncident(inc);
                    setSelectedOfficerId(officers[0]?.id ? String(officers[0].id) : '');
                  }}
                  className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-bold transition self-start sm:self-auto"
                >
                  Assign Field Officer
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Officers in Department */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-400" />
          <span>Active Department Officers ({officers.length})</span>
        </h2>

        {officers.length === 0 ? (
          <EmptyState
            title="No officers registered"
            message="No field officers have been registered for this department yet."
            icon={Users}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {officers.map((off) => (
              <div key={off.id} className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">{off.full_name}</span>
                  <span className="text-[10px] text-cyan-400 font-mono">#{off.id}</span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  {off.email}
                </div>
                <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800 flex items-center justify-between">
                  <span>Status: <strong className="text-emerald-400">{off.account_status}</strong></span>
                  <span>Joined: {new Date(off.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assignment Modal */}
      {selectedIncident && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100">
                Assign Officer to Incident
              </h3>
              <button onClick={() => setSelectedIncident(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl text-xs space-y-1">
              <span className="font-mono font-bold text-indigo-400">{selectedIncident.incident_code}</span>
              <p className="font-semibold text-slate-200">{selectedIncident.title}</p>
            </div>

            <form onSubmit={handleAssign} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Select Field Officer
                </label>
                <select
                  value={selectedOfficerId}
                  onChange={(e) => setSelectedOfficerId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  required
                >
                  {officers.map((off) => (
                    <option key={off.id} value={off.id}>
                      {off.full_name} ({off.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedIncident(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg shadow"
                >
                  {assigning ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
