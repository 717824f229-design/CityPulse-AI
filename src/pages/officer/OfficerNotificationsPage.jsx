import React from 'react';
import { useNotifications } from '../../context/NotificationContext.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Bell, CheckCheck, Clock } from 'lucide-react';

export default function OfficerNotificationsPage({ onNavigate }) {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Bell className="w-5 h-5 text-cyan-400" />
            <span>Department Notifications</span>
          </h1>
          <p className="text-xs text-slate-400">
            Realtime dispatches, assignment notices, and cross-department collaboration updates.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 border border-slate-800 text-xs font-semibold text-cyan-400 hover:text-cyan-300 rounded-lg transition self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          title="No department notifications"
          message="Your department notification stream is currently clear."
          icon={Bell}
        />
      ) : (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                if (!n.is_read) markRead(n.id);
                if (n.incident_id) onNavigate(`/officer/incidents/${n.incident_id}`);
              }}
              className={`p-4 transition cursor-pointer flex items-start justify-between gap-4 ${
                n.is_read ? 'bg-slate-900/30 text-slate-400' : 'bg-slate-800/30 text-slate-200 border-l-4 border-cyan-500'
              }`}
            >
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-xs text-slate-100">{n.title}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 uppercase">
                    {n.type.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-1 font-mono">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(n.created_at).toLocaleString()}</span>
                  {n.incident_code && <span>• {n.incident_code}</span>}
                </div>
              </div>

              {!n.is_read && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    markRead(n.id);
                  }}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
