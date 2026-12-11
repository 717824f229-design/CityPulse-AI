import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth } from '../services/authService.js';
import { logAudit } from '../services/auditService.js';
import { broadcastEvent } from '../websocket.js';

const router = Router();

// GET /api/maintenance
router.get('/', requireAuth, async (req, res) => {
  try {
    const { department_id, status, asset_id } = req.query;

    let sql = `
      SELECT mp.*, d.department_name, d.department_code,
             a.name as asset_name, a.asset_code, a.condition as asset_condition,
             u.full_name as responsible_officer_name,
             i.incident_code, i.title as incident_title
      FROM maintenance_plans mp
      LEFT JOIN departments d ON mp.department_id = d.id
      LEFT JOIN infrastructure_assets a ON mp.asset_id = a.id
      LEFT JOIN users u ON mp.responsible_officer_id = u.id
      LEFT JOIN incidents i ON mp.incident_id = i.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by department if Head or Officer
    if (req.user.role === 'DEPARTMENT_HEAD' || req.user.role === 'OFFICER') {
      if (req.user.department_id) {
        params.push(req.user.department_id);
        sql += ` AND mp.department_id = $${params.length}`;
      }
    }

    if (department_id) {
      params.push(department_id);
      sql += ` AND mp.department_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND mp.status = $${params.length}`;
    }
    if (asset_id) {
      params.push(asset_id);
      sql += ` AND mp.asset_id = $${params.length}`;
    }

    sql += ` ORDER BY mp.created_at DESC`;

    const result = await query(sql, params);
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// POST /api/maintenance (Create maintenance plan)
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      asset_id,
      department_id,
      incident_id,
      reason,
      maintenance_type = 'PREVENTIVE',
      recommended_action,
      risk_level = 'MEDIUM',
      scheduled_date,
      responsible_officer_id,
      notes
    } = req.body;

    if (!reason || !recommended_action) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Reason and recommended action are required.' }
      });
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const planCode = `MP-${dateStr}-${Math.floor(1000 + Math.random() * 9000)}`;

    const insertRes = await query(
      `INSERT INTO maintenance_plans (
        plan_code, asset_id, department_id, incident_id, reason, maintenance_type,
        recommended_action, risk_level, scheduled_date, responsible_officer_id, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PLANNED', $11)
      RETURNING *`,
      [
        planCode,
        asset_id || null,
        department_id || req.user.department_id || null,
        incident_id || null,
        reason,
        maintenance_type,
        recommended_action,
        risk_level,
        scheduled_date || null,
        responsible_officer_id || null,
        notes || null
      ]
    );

    const plan = insertRes.rows[0];

    await logAudit({
      userId: req.user.id,
      action: 'MAINTENANCE_PLAN_CREATED',
      entityType: 'MAINTENANCE_PLAN',
      entityId: plan.id,
      newValue: plan
    });

    broadcastEvent('MAINTENANCE_RECOMMENDED', { plan });

    return res.status(201).json({ success: true, data: plan });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'CREATE_ERROR', message: err.message }
    });
  }
});

// PATCH /api/maintenance/:id (Update status: SCHEDULED, IN_PROGRESS, COMPLETED, CANCELLED)
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const planId = req.params.id;
    const { status, scheduled_date, completed_date, responsible_officer_id, notes } = req.body;

    const checkRes = await query('SELECT * FROM maintenance_plans WHERE id = $1', [planId]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found.' } });
    }

    const updateRes = await query(
      `UPDATE maintenance_plans
       SET status = COALESCE($1, status),
           scheduled_date = COALESCE($2, scheduled_date),
           completed_date = COALESCE($3, completed_date),
           responsible_officer_id = COALESCE($4, responsible_officer_id),
           notes = COALESCE($5, notes),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [status || null, scheduled_date || null, completed_date || null, responsible_officer_id || null, notes || null, planId]
    );

    const updated = updateRes.rows[0];

    await logAudit({
      userId: req.user.id,
      action: 'MAINTENANCE_STATUS_UPDATED',
      entityType: 'MAINTENANCE_PLAN',
      entityId: updated.id,
      oldValue: { status: checkRes.rows[0].status },
      newValue: { status: updated.status }
    });

    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'UPDATE_ERROR', message: err.message }
    });
  }
});

export default router;
