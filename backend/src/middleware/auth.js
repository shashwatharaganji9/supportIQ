/**
 * Purpose: Verifies JWT bearer tokens and enforces database-backed permission checks for Express routes.
 * Called by: Attached to protected API routers and route handlers.
 */
import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { asyncRoute } from '../utils/asyncRoute.js';

/** Does: Verifies the bearer JWT and attaches its user claims to the Express request. Used by: Used before routes that require a signed-in user. */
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

/** Does: Builds middleware that checks whether the signed-in user's role has a requested permission. Used by: Applied to protected endpoints such as user, client, and project management. */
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
