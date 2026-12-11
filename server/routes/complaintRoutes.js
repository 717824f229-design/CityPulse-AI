import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth, requireRole } from '../services/authService.js';
import { triageComplaint, validateAiTriageOutput } from '../services/aiService.js';
import { matchOrCreateIncident } from '../services/incidentService.js';
import { logAudit } from '../services/auditService.js';
import { broadcastEvent } from '../websocket.js';
import { createNotification } from '../services/notificationService.js';

const router = Router();

// POST /api/complaints (Citizen submits new civic complaint)
// Acceptance: category, description, location (latitude/longitude), image, and optional video/voice
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      category = '',
      description = '',
      original_text = '',
      location_name = '',
      latitude,
      longitude,
      media_urls = [],
      image = null,
      image_base64 = null,
      mime_type = null,
      video_url = null,
      voice_url = null
    } = req.body;

    // 1. Strict Input Validation
    const issueText = (description || original_text || '').trim();
    if (!issueText || issueText.length < 3) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'A clear description of the civic issue is required (minimum 3 characters).' }
      });
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Valid latitude and longitude coordinates are required.' }
      });
    }

    // Collect all media items into array
    const mediaArray = Array.isArray(media_urls) ? [...media_urls] : [];
    if (image && typeof image === 'string' && !mediaArray.includes(image)) {
      mediaArray.push(image);
    }
    if (video_url && typeof video_url === 'string' && !mediaArray.includes(video_url)) {
      mediaArray.push(video_url);
    }
    if (voice_url && typeof voice_url === 'string' && !mediaArray.includes(voice_url)) {
      mediaArray.push(voice_url);
    }

    const citizenUserId = req.user.id;
    const initialCategory = category ? category.trim() : 'Civic Issue';
    const locName = location_name ? location_name.trim() : 'Reported Location';

    // 2. Persist Complaint in PostgreSQL database FIRST
    // Preserve original user input and associate with citizen
    const initialComplaintRes = await query(
      `INSERT INTO complaints (
        citizen_user_id, category, original_text, detected_language,
        normalized_text, location_name, latitude, longitude, media_urls, status
      ) VALUES ($1, $2, $3, 'en', $3, $4, $5, $6, $7, 'NEW')
      RETURNING *`,
      [
        citizenUserId,
        initialCategory,
        issueText,
        locName,
        lat,
        lng,
        JSON.stringify(mediaArray)
      ]
    );

    const initialComplaint = initialComplaintRes.rows[0];

    // 3. Integrate AI Triage Service AFTER complaint is persisted
    // Send details (text, location, media) to AI for analysis
    const rawAiTriage = await triageComplaint({
      text: initialComplaint.original_text,
      locationName: initialComplaint.location_name,
      latitude: initialComplaint.latitude,
      longitude: initialComplaint.longitude,
      imageBase64: image_base64,
      mimeType: mime_type,
      mediaUrls: mediaArray
    });

    // 4. Validate AI Output using strict schema model (Pydantic equivalent)
    // Ensures AI does not directly modify database records
    const validatedTriage = validateAiTriageOutput(rawAiTriage);

    // 5. Backend stores validated AI analysis in PostgreSQL
    const updatedComplaintRes = await query(
      `UPDATE complaints
       SET category = $1,
           detected_language = $2,
           normalized_text = $3,
           ai_analysis = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [
        validatedTriage.category,
        validatedTriage.detected_language,
        validatedTriage.normalized_text,
        JSON.stringify(validatedTriage),
        initialComplaint.id
      ]
    );

    const complaint = updatedComplaintRes.rows[0];

    // Realtime broadcast of complaint submission
    broadcastEvent('COMPLAINT_CREATED', { complaintId: complaint.id, citizenId: citizenUserId });

    // 6. Match or Create Incident + Send to correct Department + Notify Department Head
    const { incident, isNew, matchScore } = await matchOrCreateIncident({ complaint, triage: validatedTriage });

    await logAudit({
      userId: citizenUserId,
      action: 'COMPLAINT_SUBMITTED',
      entityType: 'COMPLAINT',
      entityId: complaint.id,
      newValue: {
        complaint_id: complaint.id,
        incident_id: incident.id,
        category: validatedTriage.category,
        is_new: isNew,
        ai_triage: validatedTriage
      }
    });

    return res.status(201).json({
      success: true,
      data: {
        complaint,
        incident,
        isNewIncident: isNew,
        matchScore,
        ai_triage: validatedTriage
      }
    });
  } catch (err) {
    console.error('[Submit Complaint Error]:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'SUBMIT_ERROR', message: err.message }
    });
  }
});

// GET /api/complaints/my (Shortcut for current citizen's reports)
router.get('/my', requireAuth, async (req, res) => {
  try {
    const result = await query(
      `SELECT c.*, u.full_name as citizen_name,
              i.incident_code, i.title as incident_title, i.priority_level as incident_priority,
              i.status as incident_status, d.department_name
       FROM complaints c
       LEFT JOIN users u ON c.citizen_user_id = u.id
       LEFT JOIN incidents i ON c.incident_id = i.id
       LEFT JOIN departments d ON i.primary_department_id = d.id
       WHERE c.citizen_user_id = $1
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// GET /api/complaints
router.get('/', requireAuth, async (req, res) => {
  try {
    const { status, category, limit = 50, offset = 0 } = req.query;
    let sql = `
      SELECT c.*, u.full_name as citizen_name, u.email as citizen_email,
             i.incident_code, i.title as incident_title, i.priority_level as incident_priority,
             i.status as incident_status, d.department_name
      FROM complaints c
      LEFT JOIN users u ON c.citizen_user_id = u.id
      LEFT JOIN incidents i ON c.incident_id = i.id
      LEFT JOIN departments d ON i.primary_department_id = d.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by role: CITIZEN sees only their own complaints
    if (req.user.role === 'CITIZEN') {
      params.push(req.user.id);
      sql += ` AND c.citizen_user_id = $${params.length}`;
    } else if (req.user.role === 'OFFICER' || req.user.role === 'DEPARTMENT_HEAD') {
      if (req.user.department_id) {
        params.push(req.user.department_id);
        sql += ` AND i.primary_department_id = $${params.length}`;
      }
    }

    if (status) {
      params.push(status);
      sql += ` AND c.status = $${params.length}`;
    }
    if (category) {
      params.push(category);
      sql += ` AND c.category = $${params.length}`;
    }

    sql += ` ORDER BY c.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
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

// GET /api/complaints/:id (Includes full timeline, department, assigned worker, and after-fix photo)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const complaintId = req.params.id;
    const resComplaint = await query(
      `SELECT c.*, u.full_name as citizen_name, u.email as citizen_email,
              i.incident_code, i.title as incident_title, i.priority_level as incident_priority,
              i.priority_score, i.priority_reasons, i.status as incident_status,
              i.sla_due_at, i.assigned_officer_id,
              w.full_name as assigned_worker_name,
              d.department_name, d.department_code,
              cf.rating as feedback_rating, cf.comment as feedback_comment
       FROM complaints c
       LEFT JOIN users u ON c.citizen_user_id = u.id
       LEFT JOIN incidents i ON c.incident_id = i.id
       LEFT JOIN users w ON i.assigned_officer_id = w.id
       LEFT JOIN departments d ON i.primary_department_id = d.id
       LEFT JOIN citizen_feedback cf ON c.id = cf.complaint_id
       WHERE c.id = $1`,
      [complaintId]
    );

    if (resComplaint.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Complaint not found.' }
      });
    }

    const complaint = resComplaint.rows[0];

    // Check authorization: citizen can only view their own
    if (req.user.role === 'CITIZEN' && complaint.citizen_user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized to view this complaint.' }
      });
    }

    // Fetch timeline from incident history if attached to an incident
    let timeline = [];
    let resolution = null;

    if (complaint.incident_id) {
      const historyRes = await query(
        `SELECT h.*, u.full_name as actor_name, u.role as actor_role
         FROM incident_history h
         LEFT JOIN users u ON h.actor_user_id = u.id
         WHERE h.incident_id = $1
         ORDER BY h.created_at ASC`,
        [complaint.incident_id]
      );
      timeline = historyRes.rows;

      // Fetch resolution & AFTER-FIX PHOTO
      const resRes = await query(
        `SELECT r.*, u.full_name as worker_name
         FROM resolutions r
         LEFT JOIN users u ON r.officer_user_id = u.id
         WHERE r.incident_id = $1
         ORDER BY r.created_at DESC LIMIT 1`,
        [complaint.incident_id]
      );
      if (resRes.rows.length > 0) {
        resolution = resRes.rows[0];
      }
    }

    return res.json({
      success: true,
      data: {
        complaint,
        timeline,
        resolution
      }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// POST /api/complaints/:id/feedback
router.post('/:id/feedback', requireAuth, async (req, res) => {
  try {
    const complaintId = req.params.id;
    const { rating, comment, issue_resolved = true } = req.body;

    const checkRes = await query('SELECT * FROM complaints WHERE id = $1', [complaintId]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Complaint not found.' }
      });
    }

    const complaint = checkRes.rows[0];
    if (complaint.citizen_user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the reporting citizen can provide feedback.' }
      });
    }

    // Check if feedback already submitted
    const existingFb = await query('SELECT id FROM citizen_feedback WHERE complaint_id = $1', [complaintId]);
    if (existingFb.rows.length > 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'DUPLICATE_FEEDBACK', message: 'Feedback has already been submitted for this complaint.' }
      });
    }

    const fbRes = await query(
      `INSERT INTO citizen_feedback (complaint_id, citizen_user_id, rating, comment, issue_resolved)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [complaintId, req.user.id, Math.min(Math.max(rating || 5, 1), 5), comment, issue_resolved]
    );

    return res.status(201).json({ success: true, data: fbRes.rows[0] });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FEEDBACK_ERROR', message: err.message }
    });
  }
});

// POST /api/complaints/:id/reopen (Citizen reopens if resolution is unsatisfactory or problem remains)
router.post('/:id/reopen', requireAuth, async (req, res) => {
  try {
    const complaintId = req.params.id;
    const { reason = '' } = req.body;

    const checkRes = await query(
      `SELECT c.*, i.id as inc_id, i.incident_code, i.primary_department_id, i.assigned_officer_id
       FROM complaints c
       LEFT JOIN incidents i ON c.incident_id = i.id
       WHERE c.id = $1`,
      [complaintId]
    );

    if (checkRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Complaint not found.' }
      });
    }

    const complaint = checkRes.rows[0];
    if (complaint.citizen_user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the citizen who filed this complaint can reopen it.' }
      });
    }

    const reopenReason = reason.trim() || 'Citizen reported the issue was not satisfactorily resolved or has recurred.';

    // Update complaint status to REOPENED
    await query(
      `UPDATE complaints
       SET status = 'REOPENED', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [complaintId]
    );

    // Update incident status back to IN_PROGRESS if attached
    if (complaint.incident_id) {
      await query(
        `UPDATE incidents
         SET status = 'IN_PROGRESS', recurrence_detected = TRUE,
             recurrence_count = recurrence_count + 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [complaint.incident_id]
      );

      // Add to incident timeline
      await query(
        `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
         VALUES ($1, $2, 'RESOLVED', 'IN_PROGRESS', 'ISSUE_REOPENED', $3)`,
        [complaint.incident_id, req.user.id, `Reopened by citizen #${req.user.id}: ${reopenReason}`]
      );

      // Notify Department Head
      if (complaint.primary_department_id) {
        await createNotification({
          department_id: complaint.primary_department_id,
          incident_id: complaint.incident_id,
          type: 'ISSUE_REOPENED',
          title: `Issue Reopened by Citizen: Complaint #${complaintId}`,
          message: `Citizen reported the issue is NOT resolved. Reason: "${reopenReason}". Immediate rework required.`,
          priority: 'URGENT'
        });
      }

      // Notify Assigned Worker if exists
      if (complaint.assigned_officer_id) {
        await createNotification({
          recipient_user_id: complaint.assigned_officer_id,
          incident_id: complaint.incident_id,
          type: 'ISSUE_REOPENED',
          title: `Work Reopened: ${complaint.category}`,
          message: `Citizen verified the site and reopened the issue: "${reopenReason}". Please review and perform follow-up repair.`,
          priority: 'URGENT'
        });
      }

      broadcastEvent('INCIDENT_UPDATED', { incidentId: complaint.incident_id, status: 'IN_PROGRESS', reopened: true });
    }

    await logAudit({
      userId: req.user.id,
      action: 'COMPLAINT_REOPENED',
      entityType: 'COMPLAINT',
      entityId: complaint.id,
      reason: reopenReason
    });

    return res.json({
      success: true,
      message: 'Complaint has been reopened. The department has been notified to carry out follow-up repair work.'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'REOPEN_ERROR', message: err.message }
    });
  }
});

// POST /api/complaints/:id/assign (Department Head or Admin assigns a Department Worker)
router.post('/:id/assign', requireAuth, requireRole('DEPARTMENT_HEAD', 'ADMIN'), async (req, res) => {
  try {
    const complaintId = req.params.id;
    const { worker_user_id } = req.body;

    if (!worker_user_id) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'A Department Worker must be selected.' }
      });
    }

    const workerRes = await query('SELECT * FROM users WHERE id = $1 AND role = $2', [worker_user_id, 'OFFICER']);
    if (workerRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_WORKER', message: 'Selected user is not an active Department Worker.' }
      });
    }
    const worker = workerRes.rows[0];

    const compRes = await query('SELECT * FROM complaints WHERE id = $1', [complaintId]);
    if (compRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Complaint not found.' }
      });
    }
    const complaint = compRes.rows[0];

    // Update complaint status
    await query(
      `UPDATE complaints SET status = 'ASSIGNED', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [complaintId]
    );

    // If attached to an incident, update incident assigned worker
    if (complaint.incident_id) {
      await query(
        `UPDATE incidents
         SET assigned_officer_id = $1, status = 'ASSIGNED', updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [worker.id, complaint.incident_id]
      );

      // Update open work orders
      await query(
        `UPDATE work_orders
         SET assigned_officer_id = $1, status = 'ASSIGNED', updated_at = CURRENT_TIMESTAMP
         WHERE incident_id = $2 AND status = 'PENDING'`,
        [worker.id, complaint.incident_id]
      );

      // Incident history
      await query(
        `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
         VALUES ($1, $2, 'NEW', 'ASSIGNED', 'OFFICER_ASSIGNED', $3)`,
        [complaint.incident_id, req.user.id, `Assigned to Department Worker ${worker.full_name}.`]
      );

      // Notification to Worker
      await createNotification({
        recipient_user_id: worker.id,
        incident_id: complaint.incident_id,
        type: 'WORK_ORDER_CREATED',
        title: `New Assignment: ${complaint.category}`,
        message: `Department Head assigned you to Complaint #${complaint.id} at ${complaint.location_name}. Please inspect the location and complete the fix.`,
        priority: 'HIGH'
      });

      broadcastEvent('INCIDENT_UPDATED', { incidentId: complaint.incident_id, status: 'ASSIGNED', assignedWorker: worker.full_name });
    }

    return res.json({
      success: true,
      message: `Assigned successfully to Department Worker ${worker.full_name}.`
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'ASSIGN_ERROR', message: err.message }
    });
  }
});

export default router;
