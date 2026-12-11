import React, { useEffect, useState } from 'react';
import { incidentApi } from '../../services/incidentApi.js';
import { workOrderApi } from '../../services/workOrderApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import LeafletMap from '../../components/LeafletMap.jsx';
import IncidentTimeline from '../../components/IncidentTimeline.jsx';
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  MapPin,
  Building2,
  Users,
  ShieldCheck,
  CheckCircle2,
  Upload,
  Play,
  Pause,
  Wrench,
  Activity,
  Layers,
  Sparkles,
  Info
} from 'lucide-react';

export default function OfficerIncidentDetail({ incidentId, onNavigate }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Resolution Form State
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [repairType, setRepairType] = useState('STANDARD');
  const [resolutionImage, setResolutionImage] = useState(null);
  const [submittingResolution, setSubmittingResolution] = useState(false);

  // Block Modal State
  const [blockOrderId, setBlockOrderId] = useState(null);
  const [blockedReason, setBlockedReason] = useState('');

  const loadData = async () => {
    try {
      const res = await incidentApi.getIncidentById(incidentId);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load incident details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (incidentId) loadData();
  }, [incidentId]);

  const handleWorkOrderStatus = async (orderId, newStatus, extra = {}) => {
    try {
      await workOrderApi.updateWorkOrder(orderId, { status: newStatus, ...extra });
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to update work order.');
    }
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!resolutionSummary.trim()) {
      alert('Please enter a short description of the fix.');
      return;
    }
    if (!resolutionImage) {
      alert('An After-Fix Photo is strictly required. Please upload or take a photo of the completed repair before resolving.');
      return;
    }

    setSubmittingResolution(true);
    try {
      const activeWo = data?.workOrders?.find(w => w.status === 'IN_PROGRESS' || w.status === 'ACCEPTED');
      await incidentApi.submitResolution(incidentId, {
        work_order_id: activeWo ? activeWo.id : null,
        resolution_summary: resolutionSummary.trim(),
        repair_type: repairType,
        evidence_urls: [resolutionImage],
        after_fix_photo: resolutionImage
      });
      setShowResolveModal(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to submit resolution.');
    } finally {
      setSubmittingResolution(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setResolutionImage(reader.result);
    reader.readAsDataURL(file);
  };

  if (loading) {
    return <div className="p-12 text-center text-xs text-slate-500">Querying incident details from PostgreSQL...</div>;
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-red-400">{error || 'Incident not found.'}</p>
        <button onClick={() => onNavigate('/officer/incidents')} className="text-xs text-cyan-400">
          Back to Incident Queue
        </button>
      </div>
    );
  }

  const {
    incident,
    complaints = [],
    departmentImpacts = [],
    workOrders = [],
    resolutions = [],
    monitoring = [],
    timeline = [],
    maintenancePlans = [],
    historicalSimilar = []
  } = data;

  let rootCauses = [];
  try {
    rootCauses = JSON.parse(incident.root_cause_hypotheses || '[]');
  } catch (e) {
    rootCauses = [];
  }

  let priorityReasons = [];
  try {
    priorityReasons = JSON.parse(incident.priority_reasons || '[]');
  } catch (e) {
    priorityReasons = [];
  }

  return (
    <div className="space-y-8">
      {/* Back button */}
      <button
        onClick={() => onNavigate('/officer/incidents')}
        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Queue</span>
      </button>

      {/* Main Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-bold text-indigo-400">{incident.incident_code}</span>
              <PriorityBadge priority={incident.priority_level} score={incident.priority_score} />
              <StatusBadge status={incident.status} />
              {incident.recurrence_detected && (
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-red-950 text-red-300 border border-red-800 animate-pulse">
                  ⚠️ Recurring Failure ({incident.recurrence_count} historical)
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-100">{incident.title}</h1>
            <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">{incident.summary}</p>
          </div>

          <div className="flex flex-col sm:flex-row items-start md:items-end gap-2 text-xs">
            {incident.status !== 'RESOLVED' && incident.status !== 'CLOSED' && (
              <button
                onClick={() => setShowResolveModal(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Submit Resolution</span>
              </button>
            )}
          </div>
        </div>

        {/* Priority Reasons Box */}
        {priorityReasons.length > 0 && (
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800/80 space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-cyan-400" />
              <span>Deterministic Priority Calculation Engine Evidence:</span>
            </span>
            <div className="flex flex-wrap gap-2 pt-0.5">
              {priorityReasons.map((reason, i) => (
                <span key={i} className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 font-medium">
                  • {reason}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Details, Work Orders, Historical Memory */}
        <div className="lg:col-span-2 space-y-6">
          {/* Work Orders Management */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-cyan-400" />
              <span>Field Work Orders</span>
            </h2>

            {workOrders.length === 0 ? (
              <div className="text-xs text-slate-400 p-4 border border-dashed border-slate-800 rounded-xl text-center">
                No work orders currently open for this incident.
              </div>
            ) : (
              <div className="space-y-3">
                {workOrders.map((wo) => (
                  <div key={wo.id} className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-cyan-400">{wo.order_code}</span>
                        <StatusBadge status={wo.status} />
                        <PriorityBadge priority={wo.priority} />
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        Assigned: {wo.assigned_officer_name || 'Unassigned'}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold text-slate-200">{wo.action_title}</h4>
                    <p className="text-xs text-slate-400">{wo.description}</p>

                    {wo.blocked_reason && (
                      <div className="p-2 bg-rose-950/40 border border-rose-800 rounded text-xs text-rose-300">
                        <strong>Blocked Reason:</strong> {wo.blocked_reason}
                      </div>
                    )}

                    {/* Action buttons based on state */}
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                      {wo.status === 'ASSIGNED' && (
                        <button
                          onClick={() => handleWorkOrderStatus(wo.id, 'ACCEPTED')}
                          className="px-3 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold"
                        >
                          Accept Order
                        </button>
                      )}
                      {(wo.status === 'ACCEPTED' || wo.status === 'BLOCKED') && (
                        <button
                          onClick={() => handleWorkOrderStatus(wo.id, 'IN_PROGRESS')}
                          className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-semibold flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" />
                          <span>Start Field Work</span>
                        </button>
                      )}
                      {wo.status === 'IN_PROGRESS' && (
                        <>
                          <button
                            onClick={() => {
                              const reason = prompt('Reason for blocking this work order:');
                              if (reason) handleWorkOrderStatus(wo.id, 'BLOCKED', { blocked_reason: reason });
                            }}
                            className="px-3 py-1 bg-rose-900/60 hover:bg-rose-800 text-rose-300 border border-rose-700 rounded text-xs font-semibold"
                          >
                            Block Work Order
                          </button>
                          <button
                            onClick={() => setShowResolveModal(true)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold"
                          >
                            Complete & Submit Resolution
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Root-Cause Hypotheses & Future Impact (Tagged clearly) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>AI Investigation & Root-Cause Hypotheses</span>
            </h2>

            <div className="space-y-3">
              {rootCauses.map((rc, idx) => (
                <div key={idx} className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800 uppercase">
                      {rc.type || 'POSSIBLE_CONTRIBUTING_FACTOR'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Confidence: {Math.round((rc.confidence || 0.8) * 100)}% • Source: {rc.source}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-200">{rc.factor}</h4>
                  <p className="text-xs text-slate-400">{rc.evidence}</p>
                </div>
              ))}
            </div>

            {/* Affected Citizens & Future Impact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block">
                  ESTIMATED AFFECTED POPULATION
                </span>
                <div className="text-xl font-bold text-slate-100 font-mono">
                  ~{incident.estimated_affected_citizens} citizens
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {incident.affected_population_evidence}
                </p>
              </div>

              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                  PREDICTED FUTURE IMPACT
                </span>
                <div className="text-xs font-bold text-slate-200">
                  Risk Level: {incident.future_impact_level}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {incident.future_impact_prediction}
                </p>
              </div>
            </div>
          </div>

          {/* Cross-Department Coordination & Notifications */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-400" />
              <span>Cross-Department Action Coordination</span>
            </h2>

            {departmentImpacts.length === 0 ? (
              <div className="text-xs text-slate-400 p-4 border border-dashed border-slate-800 rounded-xl text-center">
                No cross-department coordination recorded.
              </div>
            ) : (
              <div className="space-y-3">
                {departmentImpacts.map((di) => (
                  <div key={di.id} className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-slate-200">
                        {di.department_name} ({di.department_code})
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                        di.role_type === 'PRIMARY' ? 'bg-cyan-950 text-cyan-300 border-cyan-800' : 'bg-slate-900 text-slate-400 border-slate-700'
                      }`}>
                        {di.role_type} RESPONSIBILITY
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong>Impact:</strong> {di.impact_description}
                    </p>
                    <p className="text-xs text-indigo-300 bg-indigo-950/40 p-2 rounded border border-indigo-900/60 leading-relaxed">
                      <strong>Action Dispatched:</strong> {di.recommended_action}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical Incident Memory & Recurrence */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Historical Incident Memory (Within 1.5km)</span>
            </h2>

            {historicalSimilar.length === 0 ? (
              <div className="text-xs text-slate-400 p-4 border border-dashed border-slate-800 rounded-xl text-center">
                No previous incidents located within the spatial radius of this asset.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                {historicalSimilar.map((h) => (
                  <div key={h.id} className="p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-indigo-400">{h.incident_code}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{h.distance_meters}m away</span>
                    </div>
                    <div className="font-medium text-slate-200">{h.title}</div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <span>Status: {h.status}</span>
                      <span>•</span>
                      <span>Recorded: {new Date(h.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Map, Citizen Complaints, Timeline, Monitoring */}
        <div className="space-y-6">
          {/* Spatial Location Map */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-cyan-400" />
              <span>Location: {incident.location_name}</span>
            </h3>
            <LeafletMap
              incidents={[incident]}
              center={[incident.latitude, incident.longitude]}
              zoom={15}
              height="240px"
              interactive={false}
            />
          </div>

          {/* Citizen Complaints Attached */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-200">
                Citizen Complaints ({complaints.length})
              </h3>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {complaints.map((c) => (
                <div key={c.id} className="p-2.5 bg-slate-950 border border-slate-800/80 rounded-lg text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-cyan-400 font-bold">#{c.id}</span>
                    <span className="text-slate-400">{new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="text-slate-300 line-clamp-2">{c.original_text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Post-Resolution Monitoring Checkpoints */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <span>Monitoring Checkpoints</span>
            </h3>

            {monitoring.length === 0 ? (
              <p className="text-xs text-slate-400">Monitoring initiates upon resolution submission.</p>
            ) : (
              <div className="space-y-2">
                {monitoring.map((m) => (
                  <div key={m.id} className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-200">Day {m.checkpoint_day} Audit</span>
                      <StatusBadge status={m.status} />
                    </div>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      Scheduled: {new Date(m.scheduled_at).toLocaleDateString()}
                    </span>
                    {m.observations && (
                      <p className="text-[11px] text-slate-300 italic pt-1">{m.observations}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-200">Audit History Timeline</h3>
            <IncidentTimeline history={timeline} />
          </div>
        </div>
      </div>

      {/* Resolution Submission Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>Submit Completed Fix & Photo</span>
              </h3>
              <button onClick={() => setShowResolveModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleResolveSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  1. Short Fix Description *
                </label>
                <textarea
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  placeholder="Describe what was repaired or replaced on site (e.g., filled pothole with cold asphalt, sealed leaky water valve)..."
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  2. After-Fix Photo * (Strictly Required Verification Proof)
                </label>
                <div className="border border-dashed border-slate-700 hover:border-cyan-500 rounded-xl p-3 bg-slate-950 text-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-cyan-600 file:text-white file:text-xs file:font-semibold cursor-pointer"
                    required
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Upload or take a photo showing the issue completely fixed. The citizen and Department Head will see this photo.
                  </p>
                </div>
                {resolutionImage && (
                  <div className="mt-2.5 p-2 bg-slate-950 border border-emerald-800/80 rounded-xl flex items-center gap-3">
                    <img src={resolutionImage} alt="After Fix" className="h-16 w-24 rounded object-cover border border-slate-800" />
                    <div className="text-xs">
                      <span className="text-emerald-400 font-bold block">✓ After-Fix Photo Ready</span>
                      <span className="text-[11px] text-slate-400">Photo will be saved as proof of completion.</span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Repair Type
                </label>
                <select
                  value={repairType}
                  onChange={(e) => setRepairType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="STANDARD">Standard Certified Repair</option>
                  <option value="PERMANENT">Permanent Asset Overhaul</option>
                  <option value="TEMPORARY">Temporary Patch (Requires Follow-up)</option>
                  <option value="REPLACEMENT">Complete Infrastructure Replacement</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowResolveModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 hover:text-white rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingResolution}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow transition flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submittingResolution ? 'Verifying & Submitting...' : 'Mark Issue as RESOLVED'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
