import { query } from '../db/database.js';

export async function logAudit({ userId, action, entityType, entityId, oldValue = null, newValue = null, reason = null }) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_value, new_value, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId || null,
        action,
        entityType,
        entityId,
        oldValue ? (typeof oldValue === 'string' ? oldValue : JSON.stringify(oldValue)) : null,
        newValue ? (typeof newValue === 'string' ? newValue : JSON.stringify(newValue)) : null,
        reason
      ]
    );
  } catch (err) {
    console.warn('[Audit Log Error]:', err.message);
  }
}

export async function getAuditLogs(limit = 100) {
  const res = await query(
    `SELECT a.*, u.full_name, u.username, u.role
     FROM audit_logs a
     LEFT JOIN users u ON a.user_id = u.id
     ORDER BY a.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows;
}

export default {
  logAudit,
  getAuditLogs
};
