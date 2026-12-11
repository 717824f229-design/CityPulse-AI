import React from 'react';
import Navbar from '../components/Navbar.jsx';
import Sidebar from '../components/Sidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AppLayout({ children, currentPath, onNavigate }) {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Navbar onNavigate={onNavigate} currentPath={currentPath} />

      <div className="flex-1 flex w-full max-w-7xl mx-auto">
        {user && (
          <Sidebar currentPath={currentPath} onNavigate={onNavigate} />
        )}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
