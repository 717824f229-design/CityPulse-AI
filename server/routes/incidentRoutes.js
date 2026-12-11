import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth, requireRole } from '../services/authService.js';
import { createNotification } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';
import { broadcastEvent } from '../websocket.js';
import { calculateDistanceMeters } from '../services/incidentService.js';

const router = Router();

// GET /api/incidents
router.get('/', async (req, res) => {
  try {
    const { department_id, status, priority, category, recurrence, search, limit = 50, offset = 0 } = req.query;

    let sql = `
      SELECT i.*, d.department_name, d.department_code,
             u.full_name as assigned_officer_name,
             (SELECT COUNT(*) FROM incident_complaints WHERE incident_id = i.id) as complaint_count,
             (SELECT COUNT(*) FROM work_orders WHERE incident_id = i.id) as work_order_count
      FROM incidents i
      LEFT JOIN departments d ON i.primary_department_id = d.id
      LEFT JOIN users u ON i.assigned_officer_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (department_id) {
      params.push(department_id);
      sql += ` AND i.primary_department_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND i.status = $${params.length}`;
    }
    if (priority) {
      params.push(priority);
      sql += ` AND i.priority_level = $${params.length}`;
    }
    if (category) {
      params.push(category);
      sql += ` AND i.category = $${params.length}`;
    }
    if (recurrence === 'true') {
      sql += ` AND i.recurrence_detected = TRUE`;
    }
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (i.title ILIKE $${params.length} OR i.incident_code ILIKE $${params.length} OR i.location_name ILIKE $${params.length})`;
    }

    sql += ` ORDER BY
      CASE i.priority_level WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 WHEN 'P3' THEN 3 ELSE 4 END ASC,
      i.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit, 10), parseInt(offset, 10));

    const result = await query(sql, params);
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// GET /api/incidents/:id (Full Incident Details)
router.get('/:id', async (req, res) => {
  try {
    const incidentId = req.params.id;

    // 1. Core Incident info
    const incRes = await query(
      `SELECT i.*, d.department_name, d.department_code, d.contact_email as dept_email,
              u.full_name as assigned_officer_name, u.email as assigned_officer_email,
              a.name as asset_name, a.asset_code, a.condition as asset_condition
       FROM incidents i
       LEFT JOIN departments d ON i.primary_department_id = d.id
       LEFT JOIN users u ON i.assigned_officer_id = u.id
       LEFT JOIN infrastructure_assets a ON i.infrastructure_asset_id = a.id
       WHERE i.id = $1`,
      [incidentId]
    );

    if (incRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found.' }
      });
    }

    const incident = incRes.rows[0];

    // 2. Associated Complaints
    const complaintsRes = await query(
      `SELECT c.*, ic.match_score, u.full_name as citizen_name
       FROM incident_complaints ic
       JOIN complaints c ON ic.complaint_id = c.id
       LEFT JOIN users u ON c.citizen_user_id = u.id
       WHERE ic.incident_id = $1
       ORDER BY c.created_at ASC`,
      [incidentId]
    );

    // 3. Department Impact & Cross-department records
    const deptImpactsRes = await query(
      `SELECT di.*, d.department_name, d.department_code
       FROM department_impacts di
       JOIN departments d ON di.department_id = d.id
       WHERE di.incident_id = $1
       ORDER BY di.role_type ASC`,
      [incidentId]
    );

    // 4. Work Orders
    const workOrdersRes = await query(
      `SELECT wo.*, u.full_name as assigned_officer_name, d.department_name
       FROM work_orders wo
       LEFT JOIN users u ON wo.assigned_officer_id = u.id
       LEFT JOIN departments d ON wo.department_id = d.id
       WHERE wo.incident_id = $1
       ORDER BY wo.created_at DESC`,
      [incidentId]
    );

    // 5. Resolutions
    const resolutionsRes = await query(
      `SELECT r.*, u.full_name as officer_name, v.full_name as verified_by_name
       FROM resolutions r
       LEFT JOIN users u ON r.officer_user_id = u.id
       LEFT JOIN users v ON r.verified_by_user_id = v.id
       WHERE r.incident_id = $1
       ORDER BY r.created_at DESC`,
      [incidentId]
    );

    // 6. Monitoring Records
    const monitoringRes = await query(
      `SELECT m.*, u.full_name as officer_name
       FROM monitoring_records m
       LEFT JOIN users u ON m.officer_user_id = u.id
       WHERE m.incident_id = $1
       ORDER BY m.checkpoint_day ASC`,
      [incidentId]
    );

    // 7. Timeline / History
    const historyRes = await query(
      `SELECT h.*, u.full_name as actor_name, u.role as actor_role
       FROM incident_history h
       LEFT JOIN users u ON h.actor_user_id = u.id
       WHERE h.incident_id = $1
       ORDER BY h.created_at ASC`,
      [incidentId]
    );

    // 8. Maintenance Plans associated
    const maintenanceRes = await query(
      `SELECT mp.*, d.department_name
       FROM maintenance_plans mp
       LEFT JOIN departments d ON mp.department_id = d.id
       WHERE mp.incident_id = $1
       ORDER BY mp.created_at DESC`,
      [incidentId]
    );

    // 9. Historical Similar Incidents within 1km
    const allHistoricalRes = await query(
      `SELECT id, incident_code, title, category, status, priority_level, latitude, longitude, created_at, resolved_at
       FROM incidents
       WHERE id != $1 AND (status IN ('RESOLVED', 'CLOSED') OR recurrence_detected = TRUE)
       LIMIT 30`,
      [incidentId]
    );

    const similar = allHistoricalRes.rows
      .map(h => {
        const dist = calculateDistanceMeters(incident.latitude, incident.longitude, h.latitude, h.longitude);
        return { ...h, distance_meters: Math.round(dist) };
      })
      .filter(h => h.distance_meters <= 1500)
      .sort((a, b) => a.distance_meters - b.distance_meters);

    return res.json({
      success: true,
      data: {
        incident,
        complaints: complaintsRes.rows,
        departmentImpacts: deptImpactsRes.rows,
        workOrders: workOrdersRes.rows,
        resolutions: resolutionsRes.rows,
        monitoring: monitoringRes.rows,
        timeline: historyRes.rows,
        maintenancePlans: maintenanceRes.rows,
        historicalSimilar: similar
      }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// POST /api/incidents/:id/assign (Head or Admin assigns officer)
router.post('/:id/assign', requireAuth, requireRole('DEPARTMENT_HEAD', 'ADMIN'), async (req, res) => {
  try {
    const incidentId = req.params.id;
    const { officer_user_id } = req.body;

    const officerRes = await query('SELECT * FROM users WHERE id = $1 AND role = $2', [officer_user_id, 'OFFICER']);
    if (officerRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OFFICER', message: 'Assigned user must be an active officer.' }
      });
    }
    const officer = officerRes.rows[0];

    const incRes = await query('SELECT * FROM incidents WHERE id = $1', [incidentId]);
    if (incRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found.' } });
    }
    const incident = incRes.rows[0];

    // Update incident status to ASSIGNED and assign officer
    await query(
      `UPDATE incidents
       SET assigned_officer_id = $1, status = 'ASSIGNED', updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [officer.id, incidentId]
    );

    // Update or assign open work orders
    await query(
      `UPDATE work_orders
       SET assigned_officer_id = $1, status = 'ASSIGNED', updated_at = CURRENT_TIMESTAMP
       WHERE incident_id = $2 AND status = 'PENDING'`,
      [officer.id, incidentId]
    );

    // Log history
    await query(
      `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
       VALUES ($1, $2, $3, 'ASSIGNED', 'OFFICER_ASSIGNED', $4)`,
      [incidentId, req.user.id, incident.status, `Assigned to Officer ${officer.full_name}.`]
    );

    // Notification to Officer
    await createNotification({
      recipient_user_id: officer.id,
      incident_id: incident.id,
      type: 'WORK_ORDER_CREATED',
      title: `Assignment: ${incident.title}`,
      message: `You have been assigned to Incident ${incident.incident_code} (${incident.priority_level}).`,
      priority: incident.priority_level === 'P1' ? 'URGENT' : 'HIGH'
    });

    broadcastEvent('INCIDENT_UPDATED', { incidentId, assignedOfficerId: officer.id, status: 'ASSIGNED' });

    return res.json({ success: true, message: 'Officer assigned successfully.' });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'ASSIGN_ERROR', message: err.message }
    });
  }
});

// POST /api/incidents/:id/work-orders (Create additional work order)
router.post('/:id/work-orders', requireAuth, requireRole('OFFICER', 'DEPARTMENT_HEAD', 'ADMIN'), async (req, res) => {
  try {
    const incidentId = req.params.id;
    const { department_id, assigned_officer_id, action_title, description, priority } = req.body;

    if (!action_title || !description) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Action title and description are required.' }
      });
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const orderCode = `WO-${dateStr}-${Math.floor(1000 + Math.random() * 9000)}`;

    const insertRes = await query(
      `INSERT INTO work_orders (order_code, incident_id, department_id, assigned_officer_id, action_title, description, priority, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        orderCode,
        incidentId,
        department_id || null,
        assigned_officer_id || null,
        action_title,
        description,
        priority || 'P3',
        assigned_officer_id ? 'ASSIGNED' : 'PENDING'
      ]
    );

    const workOrder = insertRes.rows[0];

    // Notification if assigned to officer
    if (assigned_officer_id) {
      await createNotification({
        recipient_user_id: assigned_officer_id,
        incident_id: incidentId,
        type: 'WORK_ORDER_CREATED',
        title: `Work Order: ${action_title}`,
        message: description,
        priority: priority === 'P1' ? 'URGENT' : 'NORMAL'
      });
    }

    broadcastEvent('WORK_ORDER_CREATED', { workOrder });

    return res.status(201).json({ success: true, data: workOrder });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'CREATE_ERROR', message: err.message }
    });
  }
});

// POST /api/incidents/:id/resolve (Department Worker submits resolution with required after-fix photo)
router.post('/:id/resolve', requireAuth, requireRole('OFFICER', 'DEPARTMENT_HEAD', 'ADMIN'), async (req, res) => {
  try {
    const incidentId = req.params.id;
    const {
      work_order_id,
      resolution_summary,
      repair_type = 'STANDARD',
      evidence_urls = [],
      after_fix_photo = null
    } = req.body;

    const shortFixDesc = (resolution_summary || '').trim();
    if (!shortFixDesc) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'A short fix description is required.' }
      });
    }

    // System checks that the after-fix photo exists
    // Only then status becomes RESOLVED
    const photos = Array.isArray(evidence_urls) && evidence_urls.length > 0
      ? [...evidence_urls]
      : (after_fix_photo ? [after_fix_photo] : []);

    if (photos.length === 0 || !photos[0]) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'AFTER_FIX_PHOTO_REQUIRED',
          message: 'An after-fix photo is strictly required before an issue can be marked as RESOLVED. Please take and upload a photo of the completed repair.'
        }
      });
    }

    const incRes = await query('SELECT * FROM incidents WHERE id = $1', [incidentId]);
    if (incRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found.' } });
    }
    const incident = incRes.rows[0];

    const primaryAfterFixPhoto = photos[0];

    // Insert resolution record with AFTER-FIX PHOTO
    const resInsert = await query(
      `INSERT INTO resolutions (incident_id, work_order_id, officer_user_id, resolution_summary, repair_type, evidence_urls, after_fix_photo_url, verification_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING')
       RETURNING *`,
      [
        incidentId,
        work_order_id || null,
        req.user.id,
        shortFixDesc,
        repair_type,
        JSON.stringify(photos),
        primaryAfterFixPhoto
      ]
    );

    // Update work order if applicable
    if (work_order_id) {
      await query(
        `UPDATE work_orders SET status = 'COMPLETED', completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [work_order_id]
      );
    }

    // System checks passed: Only now does status become RESOLVED
    await query(
      `UPDATE incidents
       SET status = 'RESOLVED', resolved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [incidentId]
    );

    // Update associated complaints to RESOLVED
    await query(
      `UPDATE complaints SET status = 'RESOLVED', updated_at = CURRENT_TIMESTAMP WHERE incident_id = $1`,
      [incidentId]
    );

    // Log history
    await query(
      `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
       VALUES ($1, $2, $3, 'RESOLVED', 'RESOLUTION_SUBMITTED', $4)`,
      [
        incidentId,
        req.user.id,
        incident.status,
        `Resolved by Department Worker ${req.user.full_name}. Fix notes: "${shortFixDesc}". After-fix photo verified.`
      ]
    );

    // Schedule 3 Monitoring checkpoints: Day 1, Day 7, Day 30
    const checkpoints = [1, 7, 30];
    for (const cp of checkpoints) {
      await query(
        `INSERT INTO monitoring_records (incident_id, checkpoint_day, scheduled_at, status)
         VALUES ($1, $2, CURRENT_TIMESTAMP + ($3 || ' days')::INTERVAL, 'SCHEDULED')`,
        [incidentId, cp, cp.toString()]
      );
    }

    // Citizen who originally raised the complaint gets notification!
    const citizenComplaints = await query(
      `SELECT c.id, c.citizen_user_id, c.category, u.full_name
       FROM complaints c
       LEFT JOIN users u ON c.citizen_user_id = u.id
       WHERE c.incident_id = $1`,
      [incidentId]
    );

    for (const comp of citizenComplaints.rows) {
      if (comp.citizen_user_id) {
        await createNotification({
          recipient_user_id: comp.citizen_user_id,
          incident_id: incident.id,
          type: 'ISSUE_RESOLVED',
          title: `Your ${incident.category} Issue Has Been Resolved!`,
          message: `Department Worker ${req.user.full_name} has completed the repair. View the after-fix photo and rate the resolution in My Reports.`,
          priority: 'HIGH'
        });
      }
    }

    // Department Head Notification for verification
    if (incident.primary_department_id) {
      await createNotification({
        department_id: incident.primary_department_id,
        incident_id: incident.id,
        type: 'VERIFICATION_REQUIRED',
        title: `Verification Required: ${incident.title}`,
        message: `Department Worker ${req.user.full_name} completed resolution with after-fix photo. Quality audit and verification required.`,
        priority: 'HIGH'
      });
    }

    broadcastEvent('RESOLUTION_SUBMITTED', { incidentId, status: 'RESOLVED', afterFixPhoto: primaryAfterFixPhoto });

    return res.status(201).json({
      success: true,
      data: resInsert.rows[0],
      message: 'Resolution submitted with after-fix photo. Status updated to RESOLVED. Citizen notified.'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'RESOLVE_ERROR', message: err.message }
    });
  }
});

// POST /api/incidents/:id/verify (Head/Admin verifies resolution)
router.post('/:id/verify', requireAuth, requireRole('DEPARTMENT_HEAD', 'ADMIN'), async (req, res) => {
  try {
    const incidentId = req.params.id;
    const { approved = true, notes } = req.body;

    const resCheck = await query('SELECT * FROM resolutions WHERE incident_id = $1 ORDER BY created_at DESC LIMIT 1', [incidentId]);
    if (resCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_RESOLUTION', message: 'No resolution found to verify.' }
      });
    }

    const verificationStatus = approved ? 'VERIFIED' : 'REJECTED';
    await query(
      `UPDATE resolutions
       SET verification_status = $1, verified_by_user_id = $2, verified_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [verificationStatus, req.user.id, resCheck.rows[0].id]
    );

    const nextStatus = approved ? 'MONITORING' : 'IN_PROGRESS';
    await query(
      `UPDATE incidents SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [nextStatus, incidentId]
    );

    await query(
      `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
       VALUES ($1, $2, 'RESOLVED', $3, 'VERIFICATION_CONDUCTED', $4)`,
      [incidentId, req.user.id, nextStatus, `Resolution ${verificationStatus} by ${req.user.full_name}. Notes: ${notes || 'Verified according to standards.'}`]
    );

    broadcastEvent('INCIDENT_UPDATED', { incidentId, status: nextStatus, verified: approved });

    return res.json({ success: true, message: `Resolution ${verificationStatus}.` });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'VERIFY_ERROR', message: err.message }
    });
  }
});

// POST /api/incidents/:id/monitoring (Record monitoring observation)
router.post('/:id/monitoring', requireAuth, requireRole('OFFICER', 'DEPARTMENT_HEAD', 'ADMIN'), async (req, res) => {
  try {
    const incidentId = req.params.id;
    const { checkpoint_id, recurrence_observed = false, observations } = req.body;

    const recordRes = await query('SELECT * FROM monitoring_records WHERE id = $1', [checkpoint_id]);
    if (recordRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Checkpoint record not found.' } });
    }

    const newStatus = recurrence_observed ? 'FAILED_RECURRENCE' : 'PASSED';
    await query(
      `UPDATE monitoring_records
       SET status = $1, observations = $2, recurrence_detected = $3,
           conducted_at = CURRENT_TIMESTAMP, officer_user_id = $4
       WHERE id = $5`,
      [newStatus, observations, recurrence_observed, req.user.id, checkpoint_id]
    );

    // If recurrence observed during monitoring
    if (recurrence_observed) {
      await query(
        `UPDATE incidents
         SET status = 'IN_PROGRESS', recurrence_detected = TRUE,
             recurrence_count = recurrence_count + 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [incidentId]
      );

      // Mark resolution as INEFFECTIVE
      await query(
        `UPDATE resolutions SET effectiveness = 'INEFFECTIVE' WHERE incident_id = $1`,
        [incidentId]
      );

      // Log history
      await query(
        `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
         VALUES ($1, $2, 'MONITORING', 'IN_PROGRESS', 'MONITORING_RECURRENCE_DETECTED', $3)`,
        [incidentId, req.user.id, `Failure recurrence confirmed during Day ${recordRes.rows[0].checkpoint_day} monitoring. Observations: ${observations}`]
      );

      // Notification
      const incRes = await query('SELECT * FROM incidents WHERE id = $1', [incidentId]);
      const inc = incRes.rows[0];
      if (inc && inc.primary_department_id) {
        await createNotification({
          department_id: inc.primary_department_id,
          incident_id: incidentId,
          type: 'RECURRENCE_DETECTED',
          title: `ALERT: Recurrence Observed for ${inc.title}`,
          message: `Post-repair monitoring detected recurrence. Root cause re-evaluation & preventive maintenance required.`,
          priority: 'URGENT'
        });
      }
    } else {
      // Check if all checkpoints passed
      const remainingCheckpoints = await query(
        `SELECT COUNT(*) as remaining FROM monitoring_records WHERE incident_id = $1 AND status != 'PASSED'`,
        [incidentId]
      );
      if (parseInt(remainingCheckpoints.rows[0].remaining, 10) === 0) {
        // Close incident permanently
        await query(
          `UPDATE incidents SET status = 'CLOSED', closed_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [incidentId]
        );
        await query(
          `UPDATE resolutions SET effectiveness = 'SUCCESSFUL' WHERE incident_id = $1`,
          [incidentId]
        );
      }
    }

    broadcastEvent('MONITORING_UPDATED', { incidentId, checkpointId: checkpoint_id, status: newStatus });

    return res.json({ success: true, message: 'Monitoring record updated.' });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'MONITORING_ERROR', message: err.message }
    });
  }
});

export default router;
