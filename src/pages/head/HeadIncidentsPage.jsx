import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { incidentApi } from '../../services/incidentApi.js';
import { userApi } from '../../services/userApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { ListTodo, CheckCircle2, XCircle, ArrowRight, ShieldCheck, UserCheck, Users } from 'lucide-react';

export default function HeadIncidentsPage({ onNavigate }) {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');

  // Assign Worker Modal
  const [assigningIncident, setAssigningIncident] = useState(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [submittingAssign, setSubmittingAssign] = useState(false);

  const loadData = async () => {
    try {
      const [incData, workerData] = await Promise.all([
        incidentApi.getIncidents({
          department_id: user?.department_id,
          status: filterStatus || undefined
        }),
        userApi.getUsers({ role: 'OFFICER', department_id: user?.department_id })
      ]);
      setIncidents(incData || []);
      setWorkers(workerData || []);
    } catch (err) {
      console.error('Failed to load incidents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user, filterStatus]);

  const handleOpenAssign = (inc) => {
    setAssigningIncident(inc);
    setSelectedWorkerId(workers[0]?.id ? String(workers[0].id) : '');
  };

  const handleAssignWorker = async (e) => {
    e.preventDefault();
    if (!assigningIncident || !selectedWorkerId) return;

    setSubmittingAssign(true);
    try {
      await incidentApi.assignOfficer(assigningIncident.id, parseInt(selectedWorkerId, 10));
      setAssigningIncident(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to assign department worker.');
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleVerify = async (incidentId, approved) => {
    const notes = prompt(
      approved
        ? 'Enter quality verification approval notes:'
        : 'Enter rejection notes / rework requirements:'
    );
    if (!notes) return;

    try {
      await incidentApi.verifyResolution(incidentId, { approved, notes });
      alert(approved ? 'Resolution verified and moved to 30-day monitoring.' : 'Resolution rejected and returned to in-progress.');
      await loadData();
    } catch (err) {
      alert(err.message || 'Verification update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <ListTodo className="w-5 h-5 text-indigo-400" />
            <span>Department Civic Incidents</span>
          </h1>
          <p className="text-xs text-slate-400">
            View complaints, assign Department Workers, and verify completed repairs.
          </p>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500 self-start sm:self-auto"
        >
          <option value="">All Statuses</option>
          <option value="NEW">New Complaints</option>
          <option value="INCIDENT_IDENTIFIED">Triage Identified</option>
          <option value="ASSIGNED">Assigned to Worker</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved (Pending Quality Check)</option>
          <option value="REOPENED">Reopened by Citizen</option>
          <option value="MONITORING">Monitoring Cycle</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying incidents from PostgreSQL...</div>
      ) : incidents.length === 0 ? (
        <EmptyState
          title="No department incidents found"
          message="Zero civic incidents recorded matching the selected filter in PostgreSQL."
          icon={ListTodo}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {incidents.map((inc) => (
            <div key={inc.id} className="p-4 space-y-3 hover:bg-slate-800/30 transition">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                  <PriorityBadge priority={inc.priority_level} score={inc.priority_score} />
                  <StatusBadge status={inc.status} />
                  {inc.recurrence_detected && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                      Recurring
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 text-xs">
                  <button
                    onClick={() => handleOpenAssign(inc)}
                    className="px-3 py-1 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-700/50 rounded-lg font-semibold flex items-center gap-1 transition"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{inc.assigned_officer_name ? 'Reassign' : 'Assign Worker'}</span>
                  </button>

                  <button
                    onClick={() => onNavigate(`/officer/incidents/${inc.id}`)}
                    className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold flex items-center gap-1 transition"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-200">{inc.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{inc.summary}</p>
                <div className="flex items-center gap-4 text-[11px] text-slate-400 mt-1 font-mono">
                  <span>Location: <strong className="text-slate-300">{inc.location_name}</strong></span>
                  <span>Assigned Worker: <strong className={inc.assigned_officer_name ? "text-cyan-400" : "text-amber-400"}>
                    {inc.assigned_officer_name || 'Unassigned'}
                  </strong></span>
                </div>
              </div>

              {/* Head Verification Action Banner for RESOLVED status */}
              {inc.status === 'RESOLVED' && (
                <div className="p-3 bg-amber-950/40 border border-amber-800/80 rounded-xl flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-amber-300">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Department Worker has completed repair and uploaded the after-fix photo. Verification required.</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleVerify(inc.id, true)}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-xs flex items-center gap-1 shadow"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve & Verify</span>
                    </button>
                    <button
                      onClick={() => handleVerify(inc.id, false)}
                      className="px-3 py-1 bg-rose-950 border border-rose-800 text-rose-300 hover:bg-rose-900 rounded font-bold text-xs flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Assign Worker Modal */}
      {assigningIncident && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-cyan-400" />
                <span>Assign Department Worker</span>
              </h3>
              <button onClick={() => setAssigningIncident(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1">
              <span className="font-mono text-indigo-400 font-bold">{assigningIncident.incident_code}</span>
              <p className="font-semibold text-slate-200">{assigningIncident.title}</p>
              <p className="text-slate-400">{assigningIncident.location_name}</p>
            </div>

            {workers.length === 0 ? (
              <div className="p-4 bg-amber-950/40 border border-amber-800 rounded-xl text-xs text-amber-300 space-y-2">
                <p className="font-bold">No Department Workers found in this department!</p>
                <p className="text-[11px] text-amber-200">
                  Please ask the Administrator to assign workers to {user?.department_name || 'this department'} in the Admin Users portal.
                </p>
              </div>
            ) : (
              <form onSubmit={handleAssignWorker} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Select Department Worker *
                  </label>
                  <select
                    value={selectedWorkerId}
                    onChange={(e) => setSelectedWorkerId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                    required
                  >
                    <option value="">-- Choose Worker --</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.full_name} (@{w.username})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setAssigningIncident(null)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingAssign || !selectedWorkerId}
                    className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg shadow disabled:opacity-50"
                  >
                    {submittingAssign ? 'Assigning...' : 'Confirm Assignment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
