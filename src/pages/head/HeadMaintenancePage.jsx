import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { maintenanceApi } from '../../services/maintenanceApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Wrench, Plus, Calendar, AlertTriangle, ArrowRight } from 'lucide-react';

export default function HeadMaintenancePage({ onNavigate }) {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [reason, setReason] = useState('');
  const [maintenanceType, setMaintenanceType] = useState('PREVENTIVE');
  const [recommendedAction, setRecommendedAction] = useState('');
  const [riskLevel, setRiskLevel] = useState('MEDIUM');
  const [scheduledDate, setScheduledDate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPlans = async () => {
    try {
      const data = await maintenanceApi.getMaintenancePlans({
        department_id: user?.department_id
      });
      setPlans(data || []);
    } catch (err) {
      console.error('Failed to load maintenance plans:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, [user]);

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    if (!reason || !recommendedAction) return;

    setSaving(true);
    try {
      await maintenanceApi.createPlan({
        department_id: user?.department_id,
        reason,
        maintenance_type: maintenanceType,
        recommended_action: recommendedAction,
        risk_level: riskLevel,
        scheduled_date: scheduledDate || null
      });
      setShowModal(false);
      setReason('');
      setRecommendedAction('');
      await loadPlans();
    } catch (err) {
      alert(err.message || 'Failed to create plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Wrench className="w-5 h-5 text-amber-400" />
            <span>Preventive & Scheduled Maintenance</span>
          </h1>
          <p className="text-xs text-slate-400">
            Maintenance plans generated from recurrence detection and asset inspections in {user?.department_name || 'department'}.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Maintenance Plan</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying maintenance plans from PostgreSQL...</div>
      ) : plans.length === 0 ? (
        <EmptyState
          title="No maintenance records available"
          message="Your department has zero maintenance records in PostgreSQL. Plans will automatically be created when recurring incidents are flagged, or you can create one manually."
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
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                    p.risk_level === 'CRITICAL' || p.risk_level === 'HIGH' ? 'bg-red-950 text-red-300 border-red-800' : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}>
                    {p.risk_level} Risk
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-950 text-indigo-300 border border-indigo-800">
                    {p.maintenance_type}
                  </span>
                </div>

                <div className="text-xs text-slate-400 font-mono">
                  Scheduled: {p.scheduled_date ? new Date(p.scheduled_date).toLocaleDateString() : 'Pending Scheduling'}
                </div>
              </div>

              <h3 className="text-xs font-bold text-slate-200">{p.reason}</h3>
              <p className="text-xs text-slate-300 bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 leading-relaxed">
                <strong>Recommended Technical Action:</strong> {p.recommended_action}
              </p>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>Asset: {p.asset_name || 'Department Infrastructure Network'}</span>
                <span>Created: {new Date(p.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Plan Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-cyan-400" />
                <span>Create Preventive Maintenance Plan</span>
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreatePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Reason / Failure Trigger *
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Chronic pipe degradation following 3 leaks this quarter"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Maintenance Type
                </label>
                <select
                  value={maintenanceType}
                  onChange={(e) => setMaintenanceType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="PREVENTIVE">Preventive Maintenance</option>
                  <option value="SCHEDULED">Scheduled Periodic Inspection</option>
                  <option value="OVERHAUL">Full Asset Structural Overhaul</option>
                  <option value="REPLACEMENT">Equipment Replacement</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Recommended Action *
                </label>
                <textarea
                  value={recommendedAction}
                  onChange={(e) => setRecommendedAction(e.target.value)}
                  placeholder="e.g. Conduct pressure audit, replace corroded valve fittings, test joints"
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Risk Level</label>
                  <select
                    value={riskLevel}
                    onChange={(e) => setRiskLevel(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Date</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg shadow"
                >
                  {saving ? 'Saving...' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
