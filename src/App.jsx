import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './layouts/AppLayout.jsx';

// Public Pages
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';

// Citizen Pages
import CitizenDashboard from './pages/citizen/CitizenDashboard.jsx';
import ReportIssuePage from './pages/citizen/ReportIssuePage.jsx';
import MyReportsPage from './pages/citizen/MyReportsPage.jsx';
import ReportDetailPage from './pages/citizen/ReportDetailPage.jsx';
import NearbyIssuesPage from './pages/citizen/NearbyIssuesPage.jsx';
import CitizenNotificationsPage from './pages/citizen/CitizenNotificationsPage.jsx';
import CitizenProfilePage from './pages/citizen/CitizenProfilePage.jsx';

// Officer Pages
import OfficerDashboard from './pages/officer/OfficerDashboard.jsx';
import OfficerIncidentQueue from './pages/officer/OfficerIncidentQueue.jsx';
import OfficerIncidentDetail from './pages/officer/OfficerIncidentDetail.jsx';
import OfficerWorkOrders from './pages/officer/OfficerWorkOrders.jsx';
import OfficerDepartmentTasks from './pages/officer/OfficerDepartmentTasks.jsx';
import OfficerMonitoringPage from './pages/officer/OfficerMonitoringPage.jsx';
import OfficerNotificationsPage from './pages/officer/OfficerNotificationsPage.jsx';

// Head Pages
import HeadDashboard from './pages/head/HeadDashboard.jsx';
import HeadTeamWorkload from './pages/head/HeadTeamWorkload.jsx';
import HeadIncidentsPage from './pages/head/HeadIncidentsPage.jsx';
import HeadRecurringPage from './pages/head/HeadRecurringPage.jsx';
import HeadMaintenancePage from './pages/head/HeadMaintenancePage.jsx';
import HeadAnalyticsPage from './pages/head/HeadAnalyticsPage.jsx';
import HeadNotificationsPage from './pages/head/HeadNotificationsPage.jsx';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx';
import AdminDepartmentsPage from './pages/admin/AdminDepartmentsPage.jsx';
import AdminInfrastructurePage from './pages/admin/AdminInfrastructurePage.jsx';
import AdminIncidentsPage from './pages/admin/AdminIncidentsPage.jsx';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage.jsx';
import AdminMaintenancePage from './pages/admin/AdminMaintenancePage.jsx';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage.jsx';
import AdminAiMonitoringPage from './pages/admin/AdminAiMonitoringPage.jsx';
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage.jsx';

import { ShieldAlert, ArrowLeft } from 'lucide-react';

export default function App() {
  const { user, loading, getDashboardPath } = useAuth();
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');

  // Sync browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo(0, 0);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 space-y-3">
        <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono">Connecting to CityPulse AI...</span>
      </div>
    );
  }

  // Parse path and params
  const renderContent = () => {
    // 1. Public Routes
    if (currentPath === '/') {
      return <LandingPage onNavigate={navigate} />;
    }
    if (currentPath === '/login') {
      if (user) {
        navigate(getDashboardPath(user.role));
        return null;
      }
      return <LoginPage onNavigate={navigate} />;
    }
    if (currentPath === '/register') {
      if (user) {
        navigate(getDashboardPath(user.role));
        return null;
      }
      return <RegisterPage onNavigate={navigate} />;
    }

    // 2. Authentication Guard
    if (!user) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
          <div className="p-3 bg-red-950/60 border border-red-800 rounded-full text-red-400">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-100">Authentication Required</h2>
          <p className="text-xs text-slate-400 max-w-sm">
            You must be signed in with an authorized account to access this section of CityPulse AI.
          </p>
          <button
            onClick={() => navigate('/login')}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold"
          >
            Go to Sign In
          </button>
        </div>
      );
    }

    // 3. Citizen Routes
    if (currentPath === '/citizen/dashboard') {
      return <CitizenDashboard onNavigate={navigate} />;
    }
    if (currentPath === '/citizen/report') {
      return <ReportIssuePage onNavigate={navigate} />;
    }
    if (currentPath === '/citizen/reports') {
      return <MyReportsPage onNavigate={navigate} />;
    }
    if (currentPath.startsWith('/citizen/reports/')) {
      const id = currentPath.split('/')[3];
      return <ReportDetailPage complaintId={id} onNavigate={navigate} />;
    }
    if (currentPath === '/citizen/nearby') {
      return <NearbyIssuesPage onNavigate={navigate} />;
    }
    if (currentPath === '/citizen/notifications') {
      return <CitizenNotificationsPage onNavigate={navigate} />;
    }
    if (currentPath === '/citizen/profile') {
      return <CitizenProfilePage />;
    }

    // 4. Officer Routes
    if (currentPath.startsWith('/officer/')) {
      if (user.role !== 'OFFICER' && user.role !== 'DEPARTMENT_HEAD' && user.role !== 'ADMIN') {
        return <ForbiddenPage onNavigate={navigate} userRole={user.role} target="Officer" />;
      }
      if (currentPath === '/officer/dashboard') return <OfficerDashboard onNavigate={navigate} />;
      if (currentPath === '/officer/incidents') return <OfficerIncidentQueue onNavigate={navigate} />;
      if (currentPath.startsWith('/officer/incidents/')) {
        const id = currentPath.split('/')[3];
        return <OfficerIncidentDetail incidentId={id} onNavigate={navigate} />;
      }
      if (currentPath === '/officer/work-orders') return <OfficerWorkOrders onNavigate={navigate} />;
      if (currentPath === '/officer/department-tasks') return <OfficerDepartmentTasks onNavigate={navigate} />;
      if (currentPath === '/officer/monitoring') return <OfficerMonitoringPage onNavigate={navigate} />;
      if (currentPath === '/officer/notifications') return <OfficerNotificationsPage onNavigate={navigate} />;
    }

    // 5. Department Head Routes
    if (currentPath.startsWith('/head/')) {
      if (user.role !== 'DEPARTMENT_HEAD' && user.role !== 'ADMIN') {
        return <ForbiddenPage onNavigate={navigate} userRole={user.role} target="Department Head" />;
      }
      if (currentPath === '/head/dashboard') return <HeadDashboard onNavigate={navigate} />;
      if (currentPath === '/head/team') return <HeadTeamWorkload onNavigate={navigate} />;
      if (currentPath === '/head/incidents') return <HeadIncidentsPage onNavigate={navigate} />;
      if (currentPath === '/head/recurring') return <HeadRecurringPage onNavigate={navigate} />;
      if (currentPath === '/head/maintenance') return <HeadMaintenancePage onNavigate={navigate} />;
      if (currentPath === '/head/analytics') return <HeadAnalyticsPage onNavigate={navigate} />;
      if (currentPath === '/head/notifications') return <HeadNotificationsPage onNavigate={navigate} />;
    }

    // 6. Admin Routes
    if (currentPath.startsWith('/admin/')) {
      if (user.role !== 'ADMIN') {
        return <ForbiddenPage onNavigate={navigate} userRole={user.role} target="Administrator" />;
      }
      if (currentPath === '/admin/dashboard') return <AdminDashboard onNavigate={navigate} />;
      if (currentPath === '/admin/users') return <AdminUsersPage onNavigate={navigate} />;
      if (currentPath === '/admin/departments') return <AdminDepartmentsPage onNavigate={navigate} />;
      if (currentPath === '/admin/infrastructure') return <AdminInfrastructurePage onNavigate={navigate} />;
      if (currentPath === '/admin/incidents') return <AdminIncidentsPage onNavigate={navigate} />;
      if (currentPath === '/admin/analytics') return <AdminAnalyticsPage onNavigate={navigate} />;
      if (currentPath === '/admin/maintenance') return <AdminMaintenancePage onNavigate={navigate} />;
      if (currentPath === '/admin/audit-logs') return <AdminAuditLogsPage onNavigate={navigate} />;
      if (currentPath === '/admin/ai-monitoring') return <AdminAiMonitoringPage onNavigate={navigate} />;
      if (currentPath === '/admin/notifications') return <AdminNotificationsPage onNavigate={navigate} />;
    }

    // 404
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6 space-y-3">
        <h2 className="text-xl font-bold text-slate-100">404 - Page Not Found</h2>
        <p className="text-xs text-slate-400">The requested civic portal route does not exist.</p>
        <button
          onClick={() => navigate(user ? getDashboardPath(user.role) : '/')}
          className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold"
        >
          Return to Dashboard
        </button>
      </div>
    );
  };

  return (
    <AppLayout currentPath={currentPath} onNavigate={navigate}>
      {renderContent()}
    </AppLayout>
  );
}

function ForbiddenPage({ onNavigate, userRole, target }) {
  const { getDashboardPath } = useAuth();
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-full text-rose-400">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h2 className="text-lg font-bold text-slate-100">403 - Access Forbidden</h2>
      <p className="text-xs text-slate-400 max-w-sm">
        Your account role (<strong className="text-cyan-400">{userRole}</strong>) is not authorized to access {target} areas.
      </p>
      <button
        onClick={() => onNavigate(getDashboardPath(userRole))}
        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold"
      >
        Go to My Authorized Dashboard
      </button>
    </div>
  );
}
