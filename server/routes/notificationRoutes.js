import { Router } from 'express';
import { requireAuth } from '../services/authService.js';
import { getUserNotifications, markAsRead, markAllAsRead } from '../services/notificationService.js';

const router = Router();

// GET /api/notifications
router.get('/', requireAuth, async (req, res) => {
  try {
    const notifications = await getUserNotifications(req.user.id, req.user.department_id);
    return res.json({ success: true, data: notifications });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'FETCH_ERROR', message: err.message }
    });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    const updated = await markAsRead(req.params.id, req.user.id);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'UPDATE_ERROR', message: err.message }
    });
  }
});

// POST /api/notifications/read-all
router.post('/read-all', requireAuth, async (req, res) => {
  try {
    await markAllAsRead(req.user.id);
    return res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'UPDATE_ERROR', message: err.message }
    });
  }
});

export default router;
