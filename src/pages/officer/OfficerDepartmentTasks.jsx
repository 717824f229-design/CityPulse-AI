import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { workOrderApi } from '../../services/workOrderApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Building2, ArrowRight } from 'lucide-react';

export default function OfficerDepartmentTasks({ onNavigate }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTasks() {
      try {
        const data = await workOrderApi.getWorkOrders({ department_id: user?.department_id });
        setTasks(data || []);
      } catch (err) {
        console.error('Failed to load department tasks:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTasks();
  }, [user]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-indigo-400" />
          <span>Department Operational Tasks</span>
        </h1>
        <p className="text-xs text-slate-400">
          All team work orders and coordinated actions across {user?.department_name || 'the department'}.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying department tasks...</div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No department tasks"
          message="There are currently zero work orders active for your department in PostgreSQL."
          icon={Building2}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {tasks.map((task) => (
            <div
              key={task.id}
              onClick={() => onNavigate(`/officer/incidents/${task.incident_id}`)}
              className="p-4 hover:bg-slate-800/30 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-indigo-400">{task.order_code}</span>
                  <PriorityBadge priority={task.priority} />
                  <StatusBadge status={task.status} />
                  <span className="text-xs text-slate-400 font-mono">Incident: {task.incident_code}</span>
                </div>
                <h3 className="text-xs font-bold text-slate-200">{task.action_title}</h3>
                <p className="text-xs text-slate-400 line-clamp-1">{task.description}</p>
                <div className="text-[11px] text-slate-400 flex items-center gap-3 pt-0.5">
                  <span>Assigned Officer: <strong className="text-slate-300">{task.assigned_officer_name || 'Unassigned'}</strong></span>
                  <span>•</span>
                  <span>Location: {task.location_name}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <span className="text-xs text-cyan-400 font-semibold flex items-center gap-1">
                  Inspect <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
