import React, { useEffect, useState } from 'react';
import { incidentApi } from '../../services/incidentApi.js';
import LeafletMap from '../../components/LeafletMap.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import { MapPin, AlertCircle } from 'lucide-react';

export default function NearbyIssuesPage({ onNavigate }) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadIncidents() {
      try {
        const data = await incidentApi.getIncidents({ limit: 100 });
        setIncidents(data || []);
      } catch (err) {
        console.error('Failed to load nearby incidents:', err);
      } finally {
        setLoading(false);
      }
    }
    loadIncidents();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-cyan-400" />
            <span>Nearby Civic Issues Map</span>
          </h1>
          <p className="text-xs text-slate-400">
            Realtime spatial map of all verified municipal incidents persisted in PostgreSQL.
          </p>
        </div>

        <div className="text-xs font-mono text-cyan-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg self-start sm:self-auto">
          {incidents.length} active incidents
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying geospatial data...</div>
      ) : (
        <div className="space-y-6">
          <LeafletMap incidents={incidents} height="480px" />

          {incidents.length === 0 ? (
            <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-xl text-center text-xs text-slate-400">
              No active civic incidents currently recorded on the map.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {incidents.slice(0, 9).map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => onNavigate && onNavigate(`/citizen/reports`)}
                  className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-2 hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                    <PriorityBadge priority={inc.priority_level} />
                  </div>
                  <h4 className="text-xs font-bold text-slate-200 line-clamp-1">{inc.title}</h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{inc.summary}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                    <span>{inc.location_name || 'Location recorded'}</span>
                    <StatusBadge status={inc.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
