/**
 * Purpose: Implements protected client listing, creation, editing, and activation endpoints.
 * Called by: Mounted at /api/clients by backend/src/server.js.
 */
import { Router } from 'express';
import { query } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';

const router = Router();
router.use(auth);
// This GET / callback handles client management; server.js mounts it under /api/clients.
router.get('/', requirePermission('clients.read'), asyncRoute(async (_req, res) => {
  const { rows } = await query(`SELECT c.id,c.name,c.client_code AS "clientCode",c.active,
    c.created_at AS "createdAt",c.updated_at AS "updatedAt",count(p.id)::int AS "projectCount"
    FROM clients c LEFT JOIN projects p ON p.client_id=c.id
    GROUP BY c.id ORDER BY c.name`);
  res.json(rows);
}));
// This POST / callback handles client management; server.js mounts it under /api/clients.
router.post('/', requirePermission('clients.write'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const code = String(req.body?.clientCode || '').trim().toUpperCase();
  if (!name || !/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(code)) return res.status(400).json({ error: 'Enter a client name and a code using 2 to 40 letters, numbers, hyphens, or underscores.' });
  const { rows } = await query(`INSERT INTO clients(name,client_code) VALUES($1,$2)
    RETURNING id,name,client_code AS "clientCode",active,created_at AS "createdAt",updated_at AS "updatedAt"`, [name, code]);
  res.status(201).json({ ...rows[0], projectCount: 0 });
}));
// This PUT /:id callback handles client management; server.js mounts it under /api/clients.
router.put('/:id', requirePermission('clients.write'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const code = String(req.body?.clientCode || '').trim().toUpperCase();
  const { rows } = await query(`UPDATE clients SET name=$1,client_code=$2,active=$3,updated_at=NOW()
    WHERE id=$4 RETURNING id,name,client_code AS "clientCode",active,created_at AS "createdAt",updated_at AS "updatedAt"`,
  [name, code, Boolean(req.body?.active), req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Client not found.' });
  res.json(rows[0]);
}));
export default router;
