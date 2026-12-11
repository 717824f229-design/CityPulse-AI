import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth, requireRole } from '../services/authService.js';
import { logAudit } from '../services/auditService.js';

const router = Router();

// GET /api/users (Admin or Department Head)
router.get('/', requireAuth, async (req, res) => {
  try {
    const { role, department_id, status } = req.query;

    let sql = `
      SELECT u.id, u.full_name, u.username, u.email, u.mobile, u.role, u.department_id,
             u.preferred_language, u.account_status, u.created_at, u.last_login_at,
             d.department_name, d.department_code
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE 1=1
    `;
    const params = [];

    // If user is Department Head, restrict to their department unless officer role queried
    if (req.user.role === 'DEPARTMENT_HEAD') {
      params.push(req.user.department_id);
      sql += ` AND u.department_id = $${params.length}`;
    } else if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized to view user directory.' }
      });
    }

    if (role) {
      params.push(role);
      sql += ` AND u.role = $${params.length}`;
    }
    if (department_id) {
      params.push(department_id);
      sql += ` AND u.department_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND u.account_status = $${params.length}`;
    }

    sql += ` ORDER BY u.created_at DESC`;

    const result = await query(sql, params);
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// GET /api/users/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (req.user.role !== 'ADMIN' && req.user.role !== 'DEPARTMENT_HEAD' && req.user.id !== parseInt(targetId, 10)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized.' }
      });
    }

    const result = await query(
      `SELECT u.id, u.full_name, u.username, u.email, u.mobile, u.role, u.department_id,
              u.preferred_language, u.account_status, u.created_at, u.last_login_at,
              d.department_name, d.department_code
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = $1`,
      [targetId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User not found.' }
      });
    }

    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// PATCH /api/users/:id (Admin: update role, assign department, deactivate)
router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const targetId = req.params.id;
    const { role, department_id, account_status } = req.body;

    const oldRes = await query('SELECT * FROM users WHERE id = $1', [targetId]);
    if (oldRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User not found.' }
      });
    }

    const oldUser = oldRes.rows[0];

    const updateRes = await query(
      `UPDATE users
       SET role = COALESCE($1, role),
           department_id = $2,
           account_status = COALESCE($3, account_status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING id, full_name, username, email, mobile, role, department_id, account_status`,
      [
        role || null,
        department_id !== undefined ? department_id : oldUser.department_id,
        account_status || null,
        targetId
      ]
    );

    const updated = updateRes.rows[0];

    await logAudit({
      userId: req.user.id,
      action: 'USER_ROLE_ASSIGNED',
      entityType: 'USER',
      entityId: updated.id,
      oldValue: { role: oldUser.role, department_id: oldUser.department_id, status: oldUser.account_status },
      newValue: { role: updated.role, department_id: updated.department_id, status: updated.account_status }
    });

    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: { code: 'UPDATE_FAILED', message: err.message }
    });
  }
});

export default router;
