import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth } from '../services/authService.js';
import { logAudit } from '../services/auditService.js';
import { broadcastEvent } from '../websocket.js';

const router = Router();

// GET /api/work-orders
router.get('/', requireAuth, async (req, res) => {
  try {
    const { department_id, status, assigned_to_me } = req.query;

    let sql = `
      SELECT wo.*, i.incident_code, i.title as incident_title, i.category as incident_category,
             i.location_name, i.latitude, i.longitude,
             u.full_name as assigned_officer_name, d.department_name
      FROM work_orders wo
      JOIN incidents i ON wo.incident_id = i.id
      LEFT JOIN users u ON wo.assigned_officer_id = u.id
      LEFT JOIN departments d ON wo.department_id = d.id
      WHERE 1=1
    `;
    const params = [];

    if (assigned_to_me === 'true' || req.user.role === 'OFFICER') {
      params.push(req.user.id);
      sql += ` AND wo.assigned_officer_id = $${params.length}`;
    } else if (req.user.role === 'DEPARTMENT_HEAD' && req.user.department_id) {
      params.push(req.user.department_id);
      sql += ` AND wo.department_id = $${params.length}`;
    }

    if (department_id) {
      params.push(department_id);
      sql += ` AND wo.department_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND wo.status = $${params.length}`;
    }

    sql += ` ORDER BY wo.created_at DESC`;

    const result = await query(sql, params);
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// PATCH /api/work-orders/:id (Update status: ACCEPTED, IN_PROGRESS, BLOCKED, COMPLETED)
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const workOrderId = req.params.id;
    const { status, notes, blocked_reason } = req.body;

    const checkRes = await query('SELECT * FROM work_orders WHERE id = $1', [workOrderId]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Work order not found.' } });
    }
    const current = checkRes.rows[0];

    // State transition validation
    const validTransitions = {
      'PENDING': ['ASSIGNED', 'ACCEPTED'],
      'ASSIGNED': ['ACCEPTED', 'IN_PROGRESS', 'BLOCKED'],
      'ACCEPTED': ['IN_PROGRESS', 'BLOCKED'],
      'IN_PROGRESS': ['BLOCKED', 'COMPLETED', 'VERIFICATION_REQUIRED'],
      'BLOCKED': ['ACCEPTED', 'IN_PROGRESS'],
      'COMPLETED': ['APPROVED', 'REJECTED'],
      'VERIFICATION_REQUIRED': ['APPROVED', 'REJECTED']
    };

    if (status && current.status !== status) {
      const allowed = validTransitions[current.status] || [];
      // Admin can override
      if (req.user.role !== 'ADMIN' && !allowed.includes(status)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_TRANSITION',
            message: `Cannot transition work order from ${current.status} to ${status}.`
          }
        });
      }
    }

    let startedAt = current.started_at;
    let completedAt = current.completed_at;
    if (status === 'IN_PROGRESS' && !startedAt) startedAt = new Date().toISOString();
    if (status === 'COMPLETED' && !completedAt) completedAt = new Date().toISOString();

    const updateRes = await query(
      `UPDATE work_orders
       SET status = COALESCE($1, status),
           notes = COALESCE($2, notes),
           blocked_reason = $3,
           started_at = $4,
           completed_at = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [status || null, notes || null, blocked_reason || null, startedAt, completedAt, workOrderId]
    );

    const updated = updateRes.rows[0];

    // If work order is moved to IN_PROGRESS, update incident status to IN_PROGRESS
    if (status === 'IN_PROGRESS') {
      await query(
        `UPDATE incidents SET status = 'IN_PROGRESS', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [current.incident_id]
      );
    }

    await logAudit({
      userId: req.user.id,
      action: 'WORK_ORDER_STATUS_CHANGED',
      entityType: 'WORK_ORDER',
      entityId: updated.id,
      oldValue: { status: current.status },
      newValue: { status: updated.status, notes }
    });

    broadcastEvent('WORK_ORDER_UPDATED', { workOrderId: updated.id, status: updated.status });

    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'UPDATE_ERROR', message: err.message }
    });
  }
});

export default router;
