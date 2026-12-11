import React, { createContext, useContext, useState, useEffect } from 'react';
import { notificationApi } from '../services/notificationApi.js';
import { subscribe } from '../services/realtime.js';
import { useAuth } from './AuthContext.jsx';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await notificationApi.getNotifications();
      setNotifications(data || []);
      const unread = (data || []).filter(n => !n.is_read).length;
      setUnreadCount(unread);
    } catch (err) {
      console.warn('[NotificationContext] Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();

    // Subscribe to realtime notification event
    const unsubscribe = subscribe('NOTIFICATION_CREATED', (newNotif) => {
      setNotifications(prev => [newNotif, ...prev]);
      setUnreadCount(c => c + 1);
    });

    return () => unsubscribe();
  }, [user]);

  const markRead = async (id) => {
    try {
      await notificationApi.markAsRead(id);
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, is_read: true } : n)
      );
      setUnreadCount(c => Math.max(0, c - 1));
    } catch (err) {
      console.error('[NotificationContext] Error marking read:', err);
    }
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('[NotificationContext] Error marking all read:', err);
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        refresh: fetchNotifications,
        markRead,
        markAllRead
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}

export default NotificationContext;
