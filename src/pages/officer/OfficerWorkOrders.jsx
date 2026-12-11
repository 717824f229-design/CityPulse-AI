import React, { useEffect, useState } from 'react';
import { workOrderApi } from '../../services/workOrderApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Briefcase, ArrowRight, Play, CheckCircle2 } from 'lucide-react';

export default function OfficerWorkOrders({ onNavigate }) {
  const [workOrders, setWorkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');

  const loadData = async () => {
    try {
      const data = await workOrderApi.getWorkOrders({
        assigned_to_me: 'true',
        status: filterStatus || undefined
      });
      setWorkOrders(data || []);
    } catch (err) {
      console.error('Failed to load work orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterStatus]);

  const handleStatusChange = async (id, status) => {
    try {
      await workOrderApi.updateWorkOrder(id, { status });
      await loadData();
    } catch (err) {
      alert(err.message || 'Status update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-cyan-400" />
            <span>My Assigned Work Orders</span>
          </h1>
          <p className="text-xs text-slate-400">
            Accept assignments, track field progression, and transition to resolution verification.
          </p>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500 self-start sm:self-auto"
        >
          <option value="">All Statuses</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="BLOCKED">Blocked</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying work orders from PostgreSQL...</div>
      ) : workOrders.length === 0 ? (
        <EmptyState
          title="No work orders found"
          message="You do not currently have any active work orders assigned to your officer account in PostgreSQL."
          icon={Briefcase}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {workOrders.map((wo) => (
            <div key={wo.id} className="p-4 space-y-2 hover:bg-slate-800/30 transition">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-400">{wo.order_code}</span>
                  <PriorityBadge priority={wo.priority} />
                  <StatusBadge status={wo.status} />
                  <span className="text-xs text-slate-400 font-mono">Incident: {wo.incident_code}</span>
                </div>

                <button
                  onClick={() => onNavigate(`/officer/incidents/${wo.incident_id}`)}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1"
                >
                  View Incident <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <h3 className="text-xs font-bold text-slate-200">{wo.action_title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{wo.description}</p>

              <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                <span>Location: {wo.location_name || 'Field asset'}</span>

                <div className="flex items-center gap-2">
                  {wo.status === 'ASSIGNED' && (
                    <button
                      onClick={() => handleStatusChange(wo.id, 'ACCEPTED')}
                      className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold"
                    >
                      Accept
                    </button>
                  )}
                  {wo.status === 'ACCEPTED' && (
                    <button
                      onClick={() => handleStatusChange(wo.id, 'IN_PROGRESS')}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-semibold flex items-center gap-1"
                    >
                      <Play className="w-3 h-3" />
                      <span>Start Work</span>
                    </button>
                  )}
                  {wo.status === 'IN_PROGRESS' && (
                    <button
                      onClick={() => onNavigate(`/officer/incidents/${wo.incident_id}`)}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold"
                    >
                      Submit Resolution Evidence
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
