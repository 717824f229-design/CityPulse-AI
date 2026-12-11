import { query } from '../db/database.js';
import { broadcastEvent } from '../websocket.js';

export async function createNotification({
  recipient_user_id = null,
  department_id = null,
  incident_id = null,
  type,
  title,
  message,
  priority = 'NORMAL'
}) {
  const res = await query(
    `INSERT INTO notifications (recipient_user_id, department_id, incident_id, type, title, message, priority)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [recipient_user_id, department_id, incident_id, type, title, message, priority]
  );

  const notif = res.rows[0];

  // Broadcast via WebSocket
  if (recipient_user_id) {
    broadcastEvent('NOTIFICATION_CREATED', notif, { userId: recipient_user_id });
  } else if (department_id) {
    broadcastEvent('NOTIFICATION_CREATED', notif, { departmentId: department_id });
  } else {
    broadcastEvent('NOTIFICATION_CREATED', notif);
  }

  return notif;
}

export async function getUserNotifications(userId, departmentId = null) {
  // Return notifications targeted to this user OR their department
  let sql = `
    SELECT n.*, i.incident_code, i.title as incident_title, d.department_name
    FROM notifications n
    LEFT JOIN incidents i ON n.incident_id = i.id
    LEFT JOIN departments d ON n.department_id = d.id
    WHERE n.recipient_user_id = $1
  `;
  const params = [userId];

  if (departmentId) {
    sql += ` OR (n.department_id = $2 AND n.recipient_user_id IS NULL)`;
    params.push(departmentId);
  }

  sql += ` ORDER BY n.created_at DESC LIMIT 100`;

  const res = await query(sql, params);
  return res.rows;
}

export async function markAsRead(notificationId, userId) {
  const res = await query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [notificationId]
  );
  return res.rows[0];
}

export async function markAllAsRead(userId) {
  await query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
     WHERE recipient_user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return { success: true };
}

export default {
  createNotification,
  getUserNotifications,
  markAsRead,
  markAllAsRead
};
