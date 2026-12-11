import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db/database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'citypulse-super-secret-jwt-key-change-in-prod';
const JWT_EXPIRES_IN = '7d';

export async function hashPassword(plaintext) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plaintext, salt);
}

export async function comparePassword(plaintext, hashed) {
  return bcrypt.compare(plaintext, hashed);
}

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      department_id: user.department_id
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

export async function registerUser({ full_name, username, email, mobile, password, preferred_language = 'en' }) {
  // Check if username or email already exists
  const existing = await query(
    'SELECT id, username, email FROM users WHERE username = $1 OR email = $2',
    [username, email]
  );
  if (existing.rows.length > 0) {
    const isEmail = existing.rows.some(r => r.email.toLowerCase() === email.toLowerCase());
    throw new Error(isEmail ? 'An account with this email already exists.' : 'Username is already taken.');
  }

  // Check how many users exist in the database
  const countRes = await query('SELECT COUNT(*) as total FROM users');
  const totalUsers = parseInt(countRes.rows[0]?.total || 0, 10);

  // If this is the very first user on a completely empty database, bootstrap as ADMIN
  // Every subsequent registration is strictly CITIZEN. Never trust frontend role.
  const role = totalUsers === 0 ? 'ADMIN' : 'CITIZEN';

  const password_hash = await hashPassword(password);

  const insertRes = await query(
    `INSERT INTO users (full_name, username, email, mobile, password_hash, role, preferred_language, account_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
     RETURNING id, full_name, username, email, mobile, role, department_id, preferred_language, account_status, created_at`,
    [full_name, username, email, mobile || null, password_hash, role, preferred_language]
  );

  const user = insertRes.rows[0];
  const token = generateToken(user);
  return { user, token };
}

export async function loginUser({ identifier, password }) {
  if (!identifier || !password) {
    throw new Error('Please provide email/username and password.');
  }

  const res = await query(
    `SELECT u.id, u.full_name, u.username, u.email, u.mobile, u.password_hash, u.role, u.department_id,
            u.preferred_language, u.account_status, d.department_name
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE LOWER(u.email) = LOWER($1) OR LOWER(u.username) = LOWER($1)`,
    [identifier]
  );

  if (res.rows.length === 0) {
    throw new Error('Invalid email/username or password.');
  }

  const user = res.rows[0];

  if (user.account_status !== 'ACTIVE') {
    throw new Error('This account has been deactivated. Please contact administrator.');
  }

  const isValid = await comparePassword(password, user.password_hash);
  if (!isValid) {
    throw new Error('Invalid email/username or password.');
  }

  // Update last login
  await query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);

  // Strip password hash
  delete user.password_hash;

  const token = generateToken(user);
  return { user, token };
}

export async function getUserById(id) {
  const res = await query(
    `SELECT u.id, u.full_name, u.username, u.email, u.mobile, u.role, u.department_id,
            u.preferred_language, u.account_status, u.created_at, u.last_login_at,
            d.department_name, d.department_code
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

// Authentication Middleware
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required. Please sign in.' }
      });
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Session expired or invalid token.' }
      });
    }

    // Verify user still exists and is active in PostgreSQL
    const user = await getUserById(payload.id);
    if (!user || user.account_status !== 'ACTIVE') {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_INACTIVE', message: 'User account is inactive or not found.' }
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'AUTH_ERROR', message: err.message }
    });
  }
}

// Role-based access control middleware
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' }
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Role ${req.user.role} is not permitted to perform this action.`
        }
      });
    }

    next();
  };
}

export default {
  hashPassword,
  comparePassword,
  generateToken,
  verifyToken,
  registerUser,
  loginUser,
  getUserById,
  requireAuth,
  requireRole
};
