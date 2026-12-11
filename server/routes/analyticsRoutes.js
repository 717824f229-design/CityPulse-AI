import { Router } from 'express';
import { requireAuth } from '../services/authService.js';
import { getSystemAnalytics, getDepartmentAnalytics, getHotspots } from '../services/analyticsService.js';

const router = Router();

// GET /api/analytics/dashboard (System overview)
router.get('/dashboard', async (req, res) => {
  try {
    const data = await getSystemAnalytics();
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'ANALYTICS_ERROR', message: err.message }
    });
  }
});

// GET /api/analytics/department (Department-specific analytics)
router.get('/department', requireAuth, async (req, res) => {
  try {
    let departmentId = req.query.department_id || req.user.department_id;
    if (!departmentId) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Department ID is required.' }
      });
    }

    const data = await getDepartmentAnalytics(departmentId);
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'ANALYTICS_ERROR', message: err.message }
    });
  }
});

// GET /api/analytics/hotspots (Spatial recurring clusters)
router.get('/hotspots', async (req, res) => {
  try {
    const hotspots = await getHotspots();
    return res.json({ success: true, data: hotspots });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'HOTSPOTS_ERROR', message: err.message }
    });
  }
});

export default router;
