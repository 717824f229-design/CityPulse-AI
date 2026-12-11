import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../services/authApi.js';
import { connectWebSocket, disconnectWebSocket } from '../services/realtime.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth state from localStorage and verify with backend
  useEffect(() => {
    async function initAuth() {
      const token = localStorage.getItem('citypulse_token');
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const { user: freshUser } = await authApi.getCurrentUser();
        setUser(freshUser);
        localStorage.setItem('citypulse_user', JSON.stringify(freshUser));
        connectWebSocket();
      } catch (err) {
        console.warn('[AuthContext] Session expired or invalid:', err.message);
        localStorage.removeItem('citypulse_token');
        localStorage.removeItem('citypulse_user');
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    initAuth();

    const handleAuthExpired = () => {
      setUser(null);
      disconnectWebSocket();
    };
    window.addEventListener('citypulse_auth_expired', handleAuthExpired);
    return () => window.removeEventListener('citypulse_auth_expired', handleAuthExpired);
  }, []);

  const login = async (identifier, password) => {
    const data = await authApi.login({ identifier, password });
    const { user: authenticatedUser, token } = data;
    localStorage.setItem('citypulse_token', token);
    localStorage.setItem('citypulse_user', JSON.stringify(authenticatedUser));
    setUser(authenticatedUser);
    connectWebSocket();
    return authenticatedUser;
  };

  const register = async (userData) => {
    const data = await authApi.register(userData);
    const { user: registeredUser, token } = data;
    localStorage.setItem('citypulse_token', token);
    localStorage.setItem('citypulse_user', JSON.stringify(registeredUser));
    setUser(registeredUser);
    connectWebSocket();
    return registeredUser;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (e) {
      // ignore logout api fail
    }
    localStorage.removeItem('citypulse_token');
    localStorage.removeItem('citypulse_user');
    setUser(null);
    disconnectWebSocket();
  };

  const getDashboardPath = (role) => {
    switch (role) {
      case 'ADMIN':
        return '/admin/dashboard';
      case 'DEPARTMENT_HEAD':
        return '/head/dashboard';
      case 'OFFICER':
        return '/officer/dashboard';
      case 'CITIZEN':
      default:
        return '/citizen/dashboard';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        isAuthenticated: !!user,
        getDashboardPath
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
