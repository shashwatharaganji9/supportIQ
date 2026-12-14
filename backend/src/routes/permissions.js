/**
 * Purpose: Implements permission listing, creation, and description updates.
 * Called by: Mounted at /api/permissions by backend/src/server.js.
 */
import { Router } from 'express';
import { query } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';

const router = Router();
router.use(auth);
// This GET / callback handles permission management; server.js mounts it under /api/permissions.
router.get('/', requirePermission('permissions.read'), asyncRoute(async (_req, res) => {
  res.json((await query('SELECT id,key,description FROM permissions ORDER BY key')).rows);
}));
// This POST / callback handles permission management; server.js mounts it under /api/permissions.
router.post('/', requirePermission('permissions.write'), asyncRoute(async (req, res) => {
  const key = String(req.body?.key || '').trim();
  if (!/^[a-z][a-z0-9_.:-]{1,119}$/.test(key)) return res.status(400).json({ error: 'Use a permission key such as tickets.read.' });
  const { rows } = await query('INSERT INTO permissions(key,description) VALUES($1,$2) RETURNING id,key,description', [key, req.body.description || '']);
  res.status(201).json(rows[0]);
}));
// This PUT /:id callback handles permission management; server.js mounts it under /api/permissions.
router.put('/:id', requirePermission('permissions.write'), asyncRoute(async (req, res) => {
  const { rows } = await query('UPDATE permissions SET description=$1 WHERE id=$2 RETURNING id,key,description', [req.body?.description || '', req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Permission not found.' });
  res.json(rows[0]);
}));

export default router;
