import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, pool } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';
import { safeUserQuery } from '../utils/user-query.js';

const router = Router();
router.use(auth);
router.get('/', requirePermission('users.read'), asyncRoute(async (_req, res) => {
  res.json((await query(safeUserQuery + ' ORDER BY u.created_at DESC')).rows);
}));
router.post('/', requirePermission('users.write'), asyncRoute(async (req, res) => {
  const username = String(req.body?.username || req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const roleId = req.body?.roleId;
  if (!username || !email || !password || !roleId) return res.status(400).json({ error: 'Username, email, password, and role are required.' });
  if (password.length < 10) return res.status(400).json({ error: 'Password must be at least 10 characters.' });
  const passwordHash = await bcrypt.hash(password, 12);
  const created = await query('INSERT INTO users(username,email,password_hash,role_id) VALUES($1,$2,$3,$4) RETURNING id', [username, email, passwordHash, roleId]);
  res.status(201).json((await query(safeUserQuery + ' WHERE u.id=$1', [created.rows[0].id])).rows[0]);
}));
router.put('/:id', requirePermission('users.write'), asyncRoute(async (req, res) => {
  const username = String(req.body?.username || req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const { roleId, active, password } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const args = [username, email, roleId, Boolean(active), req.params.id];
    const result = password
      ? await client.query('UPDATE users SET username=$1,email=$2,role_id=$3,active=$4,password_hash=$6 WHERE id=$5 RETURNING id', [...args, await bcrypt.hash(password, 12)])
      : await client.query('UPDATE users SET username=$1,email=$2,role_id=$3,active=$4 WHERE id=$5 RETURNING id', args);
    await client.query('COMMIT');
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found.' });
    res.json((await query(safeUserQuery + ' WHERE u.id=$1', [req.params.id])).rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}));
router.delete('/:id', requirePermission('users.write'), asyncRoute(async (req, res) => {
  if (String(req.params.id) === String(req.auth.sub)) return res.status(409).json({ error: 'You cannot delete your own account.' });
  const result = await query('DELETE FROM users WHERE id=$1', [req.params.id]);
  if (!result.rowCount) return res.status(404).json({ error: 'User not found.' });
  res.status(204).end();
}));

export default router;
