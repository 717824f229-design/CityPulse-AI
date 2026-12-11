import React, { useEffect, useState } from 'react';
import { incidentApi } from '../../services/incidentApi.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import PriorityBadge from '../../components/PriorityBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { ListTodo, Search, ArrowRight } from 'lucide-react';

export default function AdminIncidentsPage({ onNavigate }) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => {
    async function loadData() {
      try {
        const data = await incidentApi.getIncidents({
          search: search || undefined,
          priority: filterPriority || undefined,
          status: filterStatus || undefined,
          limit: 100
        });
        setIncidents(data || []);
      } catch (err) {
        console.error('Failed to load incidents:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [search, filterPriority, filterStatus]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
          <ListTodo className="w-5 h-5 text-indigo-400" />
          <span>City-Wide Civic Incidents</span>
        </h1>
        <p className="text-xs text-slate-400">
          Global index of all civic problems, triage scores, and inter-departmental workflows in PostgreSQL.
        </p>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row gap-3 bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
        <div className="flex-1 relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, title, or location..."
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
          />
          <Search className="absolute right-3 top-2.5 w-4 h-4 text-slate-500 pointer-events-none" />
        </div>

        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
        >
          <option value="">All Priorities</option>
          <option value="P1">P1 - Critical</option>
          <option value="P2">P2 - High</option>
          <option value="P3">P3 - Medium</option>
          <option value="P4">P4 - Low</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
        >
          <option value="">All Statuses</option>
          <option value="INCIDENT_IDENTIFIED">Incident Identified</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
          <option value="MONITORING">Monitoring</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Querying all incidents from PostgreSQL...</div>
      ) : incidents.length === 0 ? (
        <EmptyState
          title="No incidents found"
          message="No civic incidents found in PostgreSQL matching your query."
          icon={ListTodo}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {incidents.map((inc) => (
            <div
              key={inc.id}
              onClick={() => onNavigate(`/officer/incidents/${inc.id}`)}
              className="p-4 hover:bg-slate-800/30 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-indigo-400">{inc.incident_code}</span>
                  <PriorityBadge priority={inc.priority_level} score={inc.priority_score} />
                  <StatusBadge status={inc.status} />
                  {inc.recurrence_detected && (
                    <span className="px-2 py-0.2 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                      Recurring
                    </span>
                  )}
                  {inc.department_name && (
                    <span className="text-xs text-slate-300 font-semibold">• {inc.department_name}</span>
                  )}
                </div>

                <h3 className="text-xs font-bold text-slate-200">{inc.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-1">{inc.summary}</p>

                <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                  <span>Location: {inc.location_name}</span>
                  <span>•</span>
                  <span>{inc.complaint_count} citizen complaints attached</span>
                  <span>•</span>
                  <span>Officer: {inc.assigned_officer_name || 'Unassigned'}</span>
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
