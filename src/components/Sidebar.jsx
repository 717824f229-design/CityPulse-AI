import React from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  MapPin,
  Bell,
  User,
  ListTodo,
  Briefcase,
  Eye,
  Users,
  Building2,
  RefreshCcw,
  Wrench,
  BarChart3,
  Server,
  ShieldCheck,
  Cpu
} from 'lucide-react';

export default function Sidebar({ currentPath, onNavigate }) {
  const { user } = useAuth();
  const { t } = useLanguage();

  if (!user) return null;

  const role = user.role;

  let navItems = [];

  if (role === 'CITIZEN') {
    navItems = [
      { path: '/citizen/dashboard', label: t('dashboard'), icon: LayoutDashboard },
      { path: '/citizen/report', label: t('reportIssue'), icon: PlusCircle, highlight: true },
      { path: '/citizen/reports', label: t('myReports'), icon: FileText },
      { path: '/citizen/nearby', label: t('nearbyIssues'), icon: MapPin },
      { path: '/citizen/notifications', label: t('notifications'), icon: Bell },
      { path: '/citizen/profile', label: t('profile'), icon: User }
    ];
  } else if (role === 'OFFICER') {
    navItems = [
      { path: '/officer/dashboard', label: t('dashboard'), icon: LayoutDashboard },
      { path: '/officer/incidents', label: t('incidentQueue'), icon: ListTodo },
      { path: '/officer/work-orders', label: t('workOrders'), icon: Briefcase },
      { path: '/officer/department-tasks', label: t('departmentTasks'), icon: Building2 },
      { path: '/officer/monitoring', label: t('monitoring'), icon: Eye },
      { path: '/officer/notifications', label: t('notifications'), icon: Bell }
    ];
  } else if (role === 'DEPARTMENT_HEAD') {
    navItems = [
      { path: '/head/dashboard', label: t('dashboard'), icon: LayoutDashboard },
      { path: '/head/team', label: t('teamWorkload'), icon: Users },
      { path: '/head/incidents', label: t('incidents'), icon: ListTodo },
      { path: '/head/recurring', label: t('recurringIssues'), icon: RefreshCcw },
      { path: '/head/maintenance', label: t('maintenance'), icon: Wrench },
      { path: '/head/analytics', label: t('analytics'), icon: BarChart3 },
      { path: '/head/notifications', label: t('notifications'), icon: Bell }
    ];
  } else if (role === 'ADMIN') {
    navItems = [
      { path: '/admin/dashboard', label: t('dashboard'), icon: LayoutDashboard },
      { path: '/admin/users', label: t('users'), icon: Users },
      { path: '/admin/departments', label: t('departments'), icon: Building2 },
      { path: '/admin/infrastructure', label: t('infrastructure'), icon: Server },
      { path: '/admin/incidents', label: t('incidents'), icon: ListTodo },
      { path: '/admin/analytics', label: t('analytics'), icon: BarChart3 },
      { path: '/admin/maintenance', label: t('maintenance'), icon: Wrench },
      { path: '/admin/audit-logs', label: t('auditLogs'), icon: ShieldCheck },
      { path: '/admin/ai-monitoring', label: t('aiMonitoring'), icon: Cpu },
      { path: '/admin/notifications', label: t('notifications'), icon: Bell }
    ];
  }

  return (
    <aside className="w-64 shrink-0 hidden md:block bg-slate-950/60 border-r border-slate-800/80 min-h-[calc(100vh-4rem)] p-4">
      <div className="space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPath === item.path;

          return (
            <button
              key={item.path}
              onClick={() => onNavigate(item.path)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition ${
                isActive
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-sm'
                  : item.highlight
                  ? 'bg-cyan-500 text-white hover:bg-cyan-400 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : ''}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
