import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { incidentApi } from '../../services/incidentApi.js';
import { workOrderApi } from '../../services/workOrderApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { ListTodo, Briefcase, AlertTriangle, Eye, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

export default function OfficerDashboard({ onNavigate }) {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [incRes, woRes] = await Promise.all([
          incidentApi.getIncidents({ department_id: user?.department_id, limit: 20 }),
          workOrderApi.getWorkOrders({ assigned_to_me: 'true' })
        ]);
        setIncidents(incRes || []);
        setWorkOrders(woRes || []);
      } catch (err) {
        console.error('Failed to load officer dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user]);

  const assignedToMeIncidents = incidents.filter(i => i.assigned_officer_id === user?.id);
  const p1Incidents = incidents.filter(i => i.priority_level === 'P1' && i.status !== 'CLOSED');
  const activeWorkOrders = workOrders.filter(w => ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(w.status));

  return (
    <div className="space-y-8">
      {/* Welcome header */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800 uppercase">
              Department Worker Portal
            </span>
            {user?.department_name && (
              <span className="text-xs font-semibold text-slate-300">
                • {user.department_name}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
            Welcome, {user?.full_name}
          </h1>
          <p className="text-xs text-slate-400">
            Review assigned tasks, visit complaint locations, complete repairs, and upload after-fix photos to resolve issues.
          </p>
        </div>

        <button
          onClick={() => onNavigate('/officer/incidents')}
          className="px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow transition self-start sm:self-auto"
        >
          View Incident Queue
        </button>
      </div>

      {/* Metrics Row (Zero Fake Data) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">My Assigned Incidents</span>
          <div className="text-2xl font-bold text-cyan-400 font-mono">{assignedToMeIncidents.length}</div>
          <span className="text-[11px] text-cyan-300">In PostgreSQL</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Active Work Orders</span>
          <div className="text-2xl font-bold text-amber-400 font-mono">{activeWorkOrders.length}</div>
          <span className="text-[11px] text-amber-300">In progress / accepted</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Critical (P1) Incidents</span>
          <div className="text-2xl font-bold text-red-400 font-mono">{p1Incidents.length}</div>
          <span className="text-[11px] text-red-300">Immediate action SLA</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Department Queue</span>
          <div className="text-2xl font-bold text-slate-100 font-mono">{incidents.length}</div>
          <span className="text-[11px] text-slate-400">Total department records</span>
        </div>
      </div>

      {/* Active Work Orders */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-cyan-400" />
            <span>My Active Work Orders</span>
          </h2>
          <button
            onClick={() => onNavigate('/officer/work-orders')}
            className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1"
          >
            <span>All Work Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {workOrders.length === 0 ? (
          <EmptyState
            title="No work orders assigned"
            message="Your department has no work orders assigned to you currently. Inspect the department queue to accept tasks."
            icon={Briefcase}
          />
        ) : (
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
            {workOrders.slice(0, 5).map((wo) => (
              <div
                key={wo.id}
                onClick={() => onNavigate(`/officer/incidents/${wo.incident_id}`)}
                className="p-4 hover:bg-slate-800/40 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-400">{wo.order_code}</span>
                    <PriorityBadge priority={wo.priority} />
                    <StatusBadge status={wo.status} />
                  </div>
                  <h4 className="text-xs font-bold text-slate-200">{wo.action_title}</h4>
                  <p className="text-xs text-slate-400 line-clamp-1">{wo.description}</p>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="text-xs text-cyan-400 font-semibold flex items-center gap-1">
                    Execute <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assigned Incidents */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
          <ListTodo className="w-4 h-4 text-indigo-400" />
          <span>Assigned Department Incidents</span>
        </h2>

        {incidents.length === 0 ? (
          <EmptyState
            title="No department incidents found"
            message="There are currently zero civic incidents recorded for your department in PostgreSQL."
          />
        ) : (
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
            {incidents.slice(0, 8).map((inc) => (
              <div
                key={inc.id}
                onClick={() => onNavigate(`/officer/incidents/${inc.id}`)}
                className="p-4 hover:bg-slate-800/40 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                    <span className="text-xs font-semibold text-slate-200">{inc.title}</span>
                    <PriorityBadge priority={inc.priority_level} score={inc.priority_score} />
                    <StatusBadge status={inc.status} />
                    {inc.recurrence_detected && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                        Recurring
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1">{inc.summary}</p>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                    <span>{inc.location_name}</span>
                    <span>•</span>
                    <span>{inc.complaint_count} citizen complaints</span>
                    <span>•</span>
                    <span className="text-cyan-400 font-mono">SLA Due: {inc.sla_due_at ? new Date(inc.sla_due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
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
