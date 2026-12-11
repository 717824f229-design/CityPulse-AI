import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../../services/analyticsApi.js';
import LeafletMap from '../../components/LeafletMap.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { RefreshCcw, AlertTriangle, MapPin, Users, Wrench } from 'lucide-react';

export default function HeadRecurringPage({ onNavigate }) {
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHotspots() {
      try {
        const data = await analyticsApi.getHotspots();
        setHotspots(data || []);
      } catch (err) {
        console.error('Failed to load hotspots:', err);
      } finally {
        setLoading(false);
      }
    }
    loadHotspots();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <RefreshCcw className="w-5 h-5 text-amber-400" />
          <span>Spatial Recurrence Clusters & Hotspots</span>
        </h1>
        <p className="text-xs text-slate-400">
          Geospatial clustering queries computed directly in PostgreSQL to detect chronic asset failure zones.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Computing spatial recurrence clusters in PostgreSQL...</div>
      ) : hotspots.length === 0 ? (
        <EmptyState
          title="No recurring clusters detected"
          message="No recurring failure clusters found in PostgreSQL. Chronic issue hotspots appear when repeated complaints are logged in identical coordinates."
          icon={RefreshCcw}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {hotspots.map((h, idx) => (
              <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-cyan-400">
                    Cluster ({h.latitude}, {h.longitude})
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                    h.risk_level === 'HIGH' ? 'bg-red-950 text-red-300 border-red-800' : 'bg-amber-950 text-amber-300 border-amber-800'
                  }`}>
                    {h.risk_level} Risk
                  </span>
                </div>

                <h3 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{h.location}</span>
                </h3>

                <div className="text-xs text-slate-400 space-y-1">
                  <div>Categories: <strong className="text-slate-200">{h.categories}</strong></div>
                  <div>Frequency: <strong className="text-white font-mono">{h.incident_count} recorded incident(s)</strong></div>
                  <div>Estimated Impact: <strong className="text-cyan-400 font-mono">~{h.total_affected} citizens</strong></div>
                </div>

                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800/80 text-[11px] text-slate-300">
                  <strong className="text-amber-400 block mb-0.5">Recommended Action:</strong>
                  Preventive structural overhaul, continuous monitoring, and asset condition assessment.
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
