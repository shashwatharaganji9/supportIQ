/**
 * Purpose: Implements protected user listing, creation, editing, and deletion.
 * Called by: Mounted at /api/users by backend/src/server.js.
 */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, pool } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';
import { safeUserQuery } from '../utils/user-query.js';

const router = Router();
router.use(auth);
// This GET / callback handles user account management; server.js mounts it under /api/users.
router.get('/', requirePermission('users.read'), asyncRoute(async (_req, res) => {
  res.json((await query(safeUserQuery + ' ORDER BY u.created_at DESC')).rows);
}));
// This POST / callback handles user account management; server.js mounts it under /api/users.
router.post('/', requirePermission('users.write'), asyncRoute(async (req, res) => {
  const username = String(req.body?.username || req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const roleId = req.body?.roleId;
  const firstName = String(req.body?.firstName || '').trim();
  const lastName = String(req.body?.lastName || '').trim();
  if (!username || !firstName || !lastName || !email || !password || !roleId) return res.status(400).json({ error: 'First name, last name, username, email, password, and role are required.' });
  if (password.length < 10) return res.status(400).json({ error: 'Password must be at least 10 characters.' });
  const passwordHash = await bcrypt.hash(password, 12);
  const created = await query(`INSERT INTO users(username,first_name,last_name,full_name,email,password_hash,role_id)
    VALUES($1,$2,$3,NULLIF(concat_ws(' ',$2,$3),''),$4,$5,$6) RETURNING id`, [username, firstName || null, lastName || null, email, passwordHash, roleId]);
  res.status(201).json((await query(safeUserQuery + ' WHERE u.id=$1', [created.rows[0].id])).rows[0]);
}));
// This PUT /:id callback handles user account management; server.js mounts it under /api/users.
router.put('/:id', requirePermission('users.write'), asyncRoute(async (req, res) => {
  const username = String(req.body?.username || req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const { roleId, active, password } = req.body || {};
  const firstName = String(req.body?.firstName || '').trim();
  const lastName = String(req.body?.lastName || '').trim();
  if (!username || !firstName || !lastName || !email || !roleId) return res.status(400).json({ error: 'First name, last name, username, email, and role are required.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const args = [username, firstName || null, lastName || null, email, roleId, Boolean(active), req.params.id];
    const result = password
      ? await client.query(`UPDATE users SET username=$1,first_name=$2,last_name=$3,full_name=NULLIF(concat_ws(' ',$2,$3),''),email=$4,role_id=$5,active=$6,updated_at=NOW(),password_hash=$8 WHERE id=$7 RETURNING id`, [...args, await bcrypt.hash(password, 12)])
      : await client.query(`UPDATE users SET username=$1,first_name=$2,last_name=$3,full_name=NULLIF(concat_ws(' ',$2,$3),''),email=$4,role_id=$5,active=$6,updated_at=NOW() WHERE id=$7 RETURNING id`, args);
    await client.query('COMMIT');
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found.' });
    res.json((await query(safeUserQuery + ' WHERE u.id=$1', [req.params.id])).rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}));
// This DELETE /:id callback handles user account management; server.js mounts it under /api/users.
router.delete('/:id', requirePermission('users.write'), asyncRoute(async (req, res) => {
  if (String(req.params.id) === String(req.auth.sub)) return res.status(409).json({ error: 'You cannot delete your own account.' });
  const result = await query('DELETE FROM users WHERE id=$1', [req.params.id]);
  if (!result.rowCount) return res.status(404).json({ error: 'User not found.' });
  res.status(204).end();
}));

export default router;
