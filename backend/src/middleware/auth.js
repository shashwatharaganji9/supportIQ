import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { asyncRoute } from '../utils/asyncRoute.js';

export function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sign in to continue' });
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET || 'development-only-secret');
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired; sign in again' });
  }
}

export function requirePermission(permission) {
  return asyncRoute(async (req, res, next) => {
    const result = await query(`
      SELECT 1 FROM users u
      JOIN role_permissions rp ON rp.role_id=u.role_id
      JOIN permissions p ON p.id=rp.permission_id
      WHERE u.id=$1 AND u.active=TRUE AND p.key=$2
    `, [req.auth.sub, permission]);
    if (!result.rowCount) return res.status(403).json({ error: 'You do not have permission to do that' });
    next();
  });
}
