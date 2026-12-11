import React, { useEffect, useState } from 'react';
import { maintenanceApi } from '../../services/maintenanceApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Wrench } from 'lucide-react';

export default function AdminMaintenancePage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await maintenanceApi.getMaintenancePlans();
        setPlans(data || []);
      } catch (err) {
        console.error('Failed to load maintenance plans:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <Wrench className="w-5 h-5 text-amber-400" />
          <span>City Infrastructure Maintenance Master Index</span>
        </h1>
        <p className="text-xs text-slate-400">
          All preventive maintenance plans, recurring repairs, and scheduled overhauls across departments.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying maintenance plans from PostgreSQL...</div>
      ) : plans.length === 0 ? (
        <EmptyState
          title="No maintenance plans found"
          message="Zero maintenance records in PostgreSQL."
          icon={Wrench}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {plans.map((p) => (
            <div key={p.id} className="p-4 space-y-2 hover:bg-slate-800/30 transition">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-400">{p.plan_code}</span>
                  <StatusBadge status={p.status} />
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-950 border border-slate-800 text-slate-300">
                    {p.risk_level} Risk
                  </span>
                  <span className="text-xs text-indigo-400 font-semibold">• {p.department_name}</span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  Target: {p.scheduled_date ? new Date(p.scheduled_date).toLocaleDateString() : 'Unscheduled'}
                </div>
              </div>

              <h3 className="text-xs font-bold text-slate-200">{p.reason}</h3>
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
                <strong>Action:</strong> {p.recommended_action}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
