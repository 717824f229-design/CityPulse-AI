import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth, requireRole } from '../services/authService.js';
import { logAudit } from '../services/auditService.js';

const router = Router();

// GET /api/infrastructure
router.get('/', async (req, res) => {
  try {
    const { department_id, asset_type, condition, status } = req.query;

    let sql = `
      SELECT a.*, d.department_name, d.department_code,
             (SELECT COUNT(*) FROM incidents WHERE infrastructure_asset_id = a.id) as incident_count
      FROM infrastructure_assets a
      LEFT JOIN departments d ON a.responsible_department_id = d.id
      WHERE 1=1
    `;
    const params = [];

    if (department_id) {
      params.push(department_id);
      sql += ` AND a.responsible_department_id = $${params.length}`;
    }
    if (asset_type) {
      params.push(asset_type);
      sql += ` AND a.asset_type = $${params.length}`;
    }
    if (condition) {
      params.push(condition);
      sql += ` AND a.condition = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND a.status = $${params.length}`;
    }

    sql += ` ORDER BY a.created_at DESC`;

    const result = await query(sql, params);
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// POST /api/infrastructure (Admin or Dept Head)
router.post('/', requireAuth, requireRole('ADMIN', 'DEPARTMENT_HEAD'), async (req, res) => {
  try {
    const {
      asset_code,
      asset_type,
      name,
      location,
      latitude,
      longitude,
      installation_date,
      condition = 'GOOD',
      criticality = 'MEDIUM',
      responsible_department_id,
      status = 'OPERATIONAL'
    } = req.body;

    if (!asset_code || !asset_type || !name || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Asset code, type, name, latitude and longitude are required.' }
      });
    }

    const insertRes = await query(
      `INSERT INTO infrastructure_assets (
        asset_code, asset_type, name, location, latitude, longitude,
        installation_date, condition, criticality, responsible_department_id, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        asset_code.toUpperCase(),
        asset_type,
        name,
        location || 'Municipal Area',
        parseFloat(latitude),
        parseFloat(longitude),
        installation_date || null,
        condition,
        criticality,
        responsible_department_id || null,
        status
      ]
    );

    const asset = insertRes.rows[0];

    await logAudit({
      userId: req.user.id,
      action: 'INFRASTRUCTURE_ASSET_CREATED',
      entityType: 'INFRASTRUCTURE_ASSET',
      entityId: asset.id,
      newValue: asset
    });

    return res.status(201).json({ success: true, data: asset });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: { code: 'CREATE_ERROR', message: err.message }
    });
  }
});

// PATCH /api/infrastructure/:id
router.patch('/:id', requireAuth, requireRole('ADMIN', 'DEPARTMENT_HEAD', 'OFFICER'), async (req, res) => {
  try {
    const assetId = req.params.id;
    const { condition, criticality, status, next_maintenance_date, last_maintenance_date } = req.body;

    const oldRes = await query('SELECT * FROM infrastructure_assets WHERE id = $1', [assetId]);
    if (oldRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Asset not found.' } });
    }

    const updateRes = await query(
      `UPDATE infrastructure_assets
       SET condition = COALESCE($1, condition),
           criticality = COALESCE($2, criticality),
           status = COALESCE($3, status),
           next_maintenance_date = COALESCE($4, next_maintenance_date),
           last_maintenance_date = COALESCE($5, last_maintenance_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [condition, criticality, status, next_maintenance_date, last_maintenance_date, assetId]
    );

    const updated = updateRes.rows[0];

    await logAudit({
      userId: req.user.id,
      action: 'INFRASTRUCTURE_ASSET_UPDATED',
      entityType: 'INFRASTRUCTURE_ASSET',
      entityId: updated.id,
      oldValue: oldRes.rows[0],
      newValue: updated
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
