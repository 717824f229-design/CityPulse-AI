import React from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import LanguageSelector from './LanguageSelector.jsx';
import { Activity, LogOut, User as UserIcon, ShieldAlert } from 'lucide-react';

export default function Navbar({ onNavigate, currentPath }) {
  const { user, logout, getDashboardPath } = useAuth();
  const { t } = useLanguage();

  const getRoleBadge = (role) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-rose-950 text-rose-300 border-rose-800';
      case 'DEPARTMENT_HEAD':
        return 'bg-purple-950 text-purple-300 border-purple-800';
      case 'OFFICER':
        return 'bg-blue-950 text-blue-300 border-blue-800';
      case 'CITIZEN':
      default:
        return 'bg-cyan-950 text-cyan-300 border-cyan-800';
    }
  };

  const getRoleDisplayName = (role) => {
    switch (role) {
      case 'OFFICER':
        return 'Department Worker';
      case 'DEPARTMENT_HEAD':
        return 'Department Head';
      case 'ADMIN':
        return 'Admin';
      case 'CITIZEN':
      default:
        return 'Citizen';
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div
          onClick={() => onNavigate(user ? getDashboardPath(user.role) : '/')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold text-slate-100 tracking-tight flex items-center gap-1.5">
              CityPulse <span className="text-cyan-400">AI</span>
            </span>
            <span className="text-[10px] text-slate-400 -mt-1 hidden sm:inline">
              Civic Issue Intelligence
            </span>
          </div>
        </div>

        {/* Right Nav actions */}
        <div className="flex items-center gap-3">
          <LanguageSelector />

          {user ? (
            <>
              <NotificationBell />

              {/* User badge */}
              <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-800">
                <div className="flex flex-col text-right">
                  <span className="text-xs font-semibold text-slate-200 truncate max-w-[140px]">
                    {user.full_name}
                  </span>
                  <div className="flex items-center justify-end gap-1">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${getRoleBadge(user.role)}`}>
                      {getRoleDisplayName(user.role)}
                    </span>
                    {user.department_name && (
                      <span className="text-[10px] text-slate-400 truncate max-w-[100px]">
                        • {user.department_name}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Logout button */}
              <button
                onClick={async () => {
                  await logout();
                  onNavigate('/login');
                }}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-slate-700 transition"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate('/login')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-900 border border-transparent hover:border-slate-800 transition"
              >
                {t('login')}
              </button>
              <button
                onClick={() => onNavigate('/register')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm hover:from-cyan-400 hover:to-blue-500 transition"
              >
                {t('register')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
