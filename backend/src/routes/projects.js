/**
 * Purpose: Implements protected project listing, creation, editing, and activation endpoints.
 * Called by: Mounted at /api/projects by backend/src/server.js.
 */
import { Router } from 'express';
import { query } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';

const router = Router();
router.use(auth);
// This GET / callback handles project management; server.js mounts it under /api/projects.
router.get('/', requirePermission('projects.read'), asyncRoute(async (_req, res) => {
  const { rows } = await query(`SELECT p.id,p.name,p.project_code AS "projectCode",p.client_id AS "clientId",
    c.name AS "clientName",p.active,p.created_at AS "createdAt",p.updated_at AS "updatedAt",
    count(DISTINCT rp.requester_user_id)::int AS "requesterCount"
    FROM projects p JOIN clients c ON c.id=p.client_id
    LEFT JOIN requester_projects rp ON rp.project_id=p.id AND rp.status='active'
    GROUP BY p.id,c.name ORDER BY c.name,p.name`);
  res.json(rows);
}));
// This POST / callback handles project management; server.js mounts it under /api/projects.
router.post('/', requirePermission('projects.write'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const code = String(req.body?.projectCode || '').trim().toUpperCase();
  const clientId = Number(req.body?.clientId);
  if (!name || !Number.isSafeInteger(clientId) || !/^[A-Z0-9][A-Z0-9_-]{1,49}$/.test(code)) return res.status(400).json({ error: 'Enter a project name, client, and valid project code.' });
  const { rows } = await query(`INSERT INTO projects(name,project_code,client_id) VALUES($1,$2,$3)
    RETURNING id,name,project_code AS "projectCode",client_id AS "clientId",active,created_at AS "createdAt",updated_at AS "updatedAt"`, [name, code, clientId]);
  res.status(201).json(rows[0]);
}));
// This PUT /:id callback handles project management; server.js mounts it under /api/projects.
router.put('/:id', requirePermission('projects.write'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const code = String(req.body?.projectCode || '').trim().toUpperCase();
  const clientId = Number(req.body?.clientId);
  const { rows } = await query(`UPDATE projects SET name=$1,project_code=$2,client_id=$3,active=$4,updated_at=NOW()
    WHERE id=$5 RETURNING id,name,project_code AS "projectCode",client_id AS "clientId",active,created_at AS "createdAt",updated_at AS "updatedAt"`,
  [name, code, clientId, Boolean(req.body?.active), req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Project not found.' });
  res.json(rows[0]);
}));
export default router;
