import { Router } from 'express';
import { registerUser, loginUser, getUserById, requireAuth } from '../services/authService.js';
import { query } from '../db/database.js';
import { logAudit } from '../services/auditService.js';

const router = Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { full_name, username, email, mobile, password, preferred_language } = req.body;
    if (!full_name || !username || !email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Full name, username, email, and password are required.' }
      });
    }

    const { user, token } = await registerUser({
      full_name,
      username,
      email,
      mobile,
      password,
      preferred_language: preferred_language || 'en'
    });

    await logAudit({
      userId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'USER',
      entityId: user.id,
      newValue: { username: user.username, role: user.role }
    });

    return res.status(201).json({
      success: true,
      data: { user, token }
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: { code: 'REGISTRATION_FAILED', message: err.message }
    });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const { user, token } = await loginUser({ identifier, password });

    await logAudit({
      userId: user.id,
      action: 'USER_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      newValue: { username: user.username, role: user.role }
    });

    return res.json({
      success: true,
      data: { user, token }
    });
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: { code: 'AUTH_FAILED', message: err.message }
    });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  // Stateless JWT logout is handled on client by clearing token
  return res.json({ success: true, message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({
    success: true,
    data: { user: req.user }
  });
});

// PATCH /api/auth/profile
router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const { full_name, mobile, preferred_language } = req.body;
    const userId = req.user.id;

    const updateRes = await query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           mobile = COALESCE($2, mobile),
           preferred_language = COALESCE($3, preferred_language),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING id, full_name, username, email, mobile, role, department_id, preferred_language, account_status`,
      [full_name, mobile, preferred_language, userId]
    );

    const updatedUser = updateRes.rows[0];
    return res.json({
      success: true,
      data: { user: updatedUser }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'UPDATE_FAILED', message: err.message }
    });
  }
});

export default router;
