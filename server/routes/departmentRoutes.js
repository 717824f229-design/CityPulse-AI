import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth, requireRole } from '../services/authService.js';
import { logAudit } from '../services/auditService.js';

const router = Router();

// GET /api/departments
router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT d.*, u.full_name as head_name,
        (SELECT COUNT(*) FROM users WHERE department_id = d.id AND role = 'OFFICER') as officer_count,
        (SELECT COUNT(*) FROM incidents WHERE primary_department_id = d.id AND status NOT IN ('CLOSED')) as active_incidents
      FROM departments d
      LEFT JOIN users u ON d.head_user_id = u.id
    `;
    const params = [];
    if (status) {
      sql += ` WHERE d.status = $1`;
      params.push(status);
    }
    sql += ` ORDER BY d.department_name ASC`;

    const result = await query(sql, params);
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// POST /api/departments (Admin only)
router.post('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const { department_name, department_code, description, contact_email, contact_phone, location, head_user_id } = req.body;
    if (!department_name || !department_code) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Department name and code are required.' }
      });
    }

    const insertRes = await query(
      `INSERT INTO departments (department_name, department_code, description, contact_email, contact_phone, location, head_user_id, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
       RETURNING *`,
      [department_name, department_code.toUpperCase(), description, contact_email, contact_phone, location, head_user_id || null]
    );

    const newDept = insertRes.rows[0];

    // If head_user_id assigned, promote user to DEPARTMENT_HEAD and link department
    if (head_user_id) {
      await query(
        `UPDATE users SET role = 'DEPARTMENT_HEAD', department_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [newDept.id, head_user_id]
      );
    }

    await logAudit({
      userId: req.user.id,
      action: 'DEPARTMENT_CREATED',
      entityType: 'DEPARTMENT',
      entityId: newDept.id,
      newValue: newDept
    });

    return res.status(201).json({ success: true, data: newDept });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: { code: 'CREATE_FAILED', message: err.message }
    });
  }
});

// PATCH /api/departments/:id (Admin only)
router.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const deptId = req.params.id;
    const { department_name, description, contact_email, contact_phone, location, head_user_id, status } = req.body;

    const oldRes = await query('SELECT * FROM departments WHERE id = $1', [deptId]);
    if (oldRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Department not found.' }
      });
    }

    const updateRes = await query(
      `UPDATE departments
       SET department_name = COALESCE($1, department_name),
           description = COALESCE($2, description),
           contact_email = COALESCE($3, contact_email),
           contact_phone = COALESCE($4, contact_phone),
           location = COALESCE($5, location),
           head_user_id = COALESCE($6, head_user_id),
           status = COALESCE($7, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [department_name, description, contact_email, contact_phone, location, head_user_id, status, deptId]
    );

    const updated = updateRes.rows[0];

    // If head_user_id updated, promote user to DEPARTMENT_HEAD and link department
    if (head_user_id) {
      await query(
        `UPDATE users SET role = 'DEPARTMENT_HEAD', department_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [deptId, head_user_id]
      );
    }

    await logAudit({
      userId: req.user.id,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'DEPARTMENT',
      entityId: updated.id,
      oldValue: oldRes.rows[0],
      newValue: updated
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
