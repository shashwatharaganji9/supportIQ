import { Router } from 'express';
import { pool, query } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';

const router = Router();
router.use(auth);

router.get('/', requirePermission('roles.read'), asyncRoute(async (_req, res) => {
  const { rows } = await query('SELECT id,name,description,self_service_selectable AS "selfServiceSelectable",created_at AS "createdAt" FROM roles ORDER BY name');
  res.json(rows);
}));
router.post('/', requirePermission('roles.write'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Role name is required.' });
  const { rows } = await query(`INSERT INTO roles(name,description,self_service_selectable)
    VALUES($1,$2,$3) RETURNING id,name,description,self_service_selectable AS "selfServiceSelectable",created_at AS "createdAt"`,
  [name, req.body.description || '', Boolean(req.body.selfServiceSelectable)]);
  res.status(201).json(rows[0]);
}));
router.put('/:id', requirePermission('roles.write'), asyncRoute(async (req, res) => {
  const { rows } = await query(`UPDATE roles SET name=$1,description=$2,self_service_selectable=$3
    WHERE id=$4 RETURNING id,name,description,self_service_selectable AS "selfServiceSelectable",created_at AS "createdAt"`,
  [String(req.body?.name || '').trim(), req.body?.description || '', Boolean(req.body?.selfServiceSelectable), req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Role not found.' });
  res.json(rows[0]);
}));
router.delete('/:id', requirePermission('roles.write'), asyncRoute(async (req, res) => {
  const result = await query(`DELETE FROM roles WHERE id=$1
    AND NOT EXISTS(SELECT 1 FROM users WHERE role_id=$1)
    AND NOT EXISTS(SELECT 1 FROM registration_requests WHERE requested_role_id=$1)`, [req.params.id]);
  if (!result.rowCount) return res.status(409).json({ error: 'Role not found or still assigned to users/requests.' });
  res.status(204).end();
}));
router.get('/:id/permissions', requirePermission('roles.read'), asyncRoute(async (req, res) => {
  const { rows } = await query(`SELECT p.id,p.key,p.description FROM permissions p
    JOIN role_permissions rp ON rp.permission_id=p.id WHERE rp.role_id=$1 ORDER BY p.key`, [req.params.id]);
  res.json(rows);
}));
router.put('/:id/permissions', requirePermission('role_permissions.write'), asyncRoute(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM role_permissions WHERE role_id=$1', [req.params.id]);
    for (const permissionId of req.body?.permissionIds || []) {
      await client.query('INSERT INTO role_permissions(role_id,permission_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [req.params.id, permissionId]);
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}));

export default router;
