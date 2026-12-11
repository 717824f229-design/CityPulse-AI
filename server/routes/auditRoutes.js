import { Router } from 'express';
import { query } from '../db/database.js';
import { requireAuth, requireRole } from '../services/authService.js';
import { getAuditLogs } from '../services/auditService.js';

const router = Router();

// GET /api/audit-logs (Admin only)
router.get('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const limit = parseInt(req.query.limit || '100', 10);
    const logs = await getAuditLogs(limit);
    return res.json({ success: true, data: logs });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// GET /api/ai-runs (Admin or Head: AI observability)
router.get('/ai-runs', requireAuth, requireRole('ADMIN', 'DEPARTMENT_HEAD'), async (req, res) => {
  try {
    const limit = parseInt(req.query.limit || '50', 10);
    const runsRes = await query(
      `SELECT id, agent_name, input_reference, model, confidence, latency_ms, status, error, created_at
       FROM ai_runs
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.json({ success: true, data: runsRes.rows });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

export default router;
