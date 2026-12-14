import { Router } from 'express';
import { pool, query } from '../db.js';
import { auth, requirePermission } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';

const router = Router();
router.use(auth);
router.get('/', requirePermission('registration_requests.read'), asyncRoute(async (_req, res) => {
  const { rows } = await query(`
    SELECT rr.id,rr.username,rr.email,rr.requested_role_id AS "requestedRoleId",
      r.name AS "requestedRoleName",rr.reason,rr.status,rr.created_at AS "createdAt",rr.reviewed_at AS "reviewedAt"
    FROM registration_requests rr JOIN roles r ON r.id=rr.requested_role_id
    ORDER BY CASE WHEN rr.status='pending' THEN 0 ELSE 1 END,rr.created_at DESC
  `);
  res.json(rows);
}));

router.post('/:id/approve', requirePermission('registration_requests.review'), asyncRoute(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT * FROM registration_requests WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!found.rows[0]) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Registration request not found.' }); }
    const request = found.rows[0];
    if (request.status !== 'pending') { await client.query('ROLLBACK'); return res.status(409).json({ error: 'This request has already been reviewed.' }); }
    const user = await client.query(`INSERT INTO users(username,email,password_hash,role_id)
      VALUES($1,$2,$3,$4) RETURNING id`, [request.username, request.email, request.password_hash, request.requested_role_id]);
    await client.query(`UPDATE registration_requests SET status='approved',password_hash=NULL,reviewed_at=NOW(),reviewed_by=$1 WHERE id=$2`, [req.auth.sub, request.id]);
    await client.query('COMMIT');
    console.info('[registration] approved', { requestId: request.id, userId: user.rows[0].id });
    res.json({ ok: true });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}));

router.post('/:id/reject', requirePermission('registration_requests.review'), asyncRoute(async (req, res) => {
  const { rows } = await query(`UPDATE registration_requests
    SET status='rejected',password_hash=NULL,reviewed_at=NOW(),reviewed_by=$1
    WHERE id=$2 AND status='pending' RETURNING id`, [req.auth.sub, req.params.id]);
  if (rows[0]) {
    console.info('[registration] rejected', { requestId: rows[0].id });
    return res.json({ ok: true });
  }
  const existing = await query('SELECT status FROM registration_requests WHERE id=$1', [req.params.id]);
  if (!existing.rows[0]) return res.status(404).json({ error: 'Registration request not found.' });
  res.status(409).json({ error: 'This request has already been reviewed.' });
}));

export default router;
