/**
 * Purpose: Implements public registration lookups/submission plus login and current-session endpoints.
 * Called by: Mounted at /api/auth by backend/src/server.js.
 */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { auth } from '../middleware/auth.js';
import { asyncRoute } from '../utils/asyncRoute.js';
import { safeUserQuery } from '../utils/user-query.js';

const router = Router();
const protectedSelfServicePermissions = [
  'roles.write', 'permissions.write', 'role_permissions.write', 'users.read', 'users.write',
  'registration_requests.read', 'registration_requests.review',
  'organization.read', 'departments.read', 'departments.write',
  'manager_assignments.write', 'department_members.read', 'department_members.write',
  'engineer_skills.write'
];

// This GET /registration-roles callback handles registration, sign-in, and session lookup; server.js mounts it under /api/auth.
router.get('/registration-roles', asyncRoute(async (_req, res) => {
  const { rows } = await query(`
    SELECT r.id,r.name FROM roles r
    WHERE r.self_service_selectable=TRUE
      AND NOT EXISTS (
        SELECT 1 FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id
        WHERE rp.role_id=r.id AND p.key=ANY($1::text[])
      )
    ORDER BY r.name
  `, [protectedSelfServicePermissions]);
  res.json(rows);
}));

// This GET /clients callback handles registration, sign-in, and session lookup; server.js mounts it under /api/auth.
router.get('/clients', asyncRoute(async (_req, res) => {
  res.json((await query('SELECT id,name,client_code AS "clientCode" FROM clients WHERE active=TRUE ORDER BY name')).rows);
}));
// This GET /projects callback handles registration, sign-in, and session lookup; server.js mounts it under /api/auth.
router.get('/projects', asyncRoute(async (req, res) => {
  const clientId = Number(req.query.clientId);
  if (!Number.isSafeInteger(clientId)) return res.json([]);
  res.json((await query(`SELECT id,name,project_code AS "projectCode",client_id AS "clientId"
    FROM projects WHERE active=TRUE AND client_id=$1 AND EXISTS(SELECT 1 FROM clients c WHERE c.id=projects.client_id AND c.active=TRUE)
    ORDER BY name`, [clientId])).rows);
}));

// This POST /register callback handles registration, sign-in, and session lookup; server.js mounts it under /api/auth.
router.post('/register', asyncRoute(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const firstName = String(req.body?.firstName || '').trim();
  const lastName = String(req.body?.lastName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const projectId = Number(req.body?.projectId);
  const reason = String(req.body?.reason || '').trim();
  const usernameLength = Array.from(username).length;

  if (usernameLength < 3 || usernameLength > 80 || /[\u0000-\u001f\u007f]/u.test(username)) {
    console.warn('[register] rejected username length/content', { usernameLength });
    return res.status(400).json({ error: 'Username must be between 3 and 80 characters.' });
  }
  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80) return res.status(400).json({ error: 'First and last name are required (up to 80 characters each).' });
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 255) {
    console.warn('[register] rejected invalid email');
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (password.length < 10 || password.length > 200) {
    console.warn('[register] rejected password length', { passwordLength: password.length });
    return res.status(400).json({ error: 'Password must be at least 10 characters.' });
  }
  if (!Number.isSafeInteger(projectId)) return res.status(400).json({ error: 'Choose an active project.' });
  if (reason.length < 10 || reason.length > 1000) {
    console.warn('[register] rejected reason length', { reasonLength: reason.length });
    return res.status(400).json({ error: 'Explain why you need access in 10 to 1000 characters.' });
  }

  const role = await query("SELECT id FROM roles WHERE name='REQUESTER'");
  const project = await query(`SELECT p.id FROM projects p JOIN clients c ON c.id=p.client_id
    WHERE p.id=$1 AND p.active=TRUE AND c.active=TRUE`, [projectId]);
  if (!project.rowCount) return res.status(400).json({ error: 'Choose an active project belonging to an active client.' });

  const duplicate = await query(`
    SELECT 1 FROM users WHERE LOWER(email)=LOWER($1) OR LOWER(username)=LOWER($2)
    UNION ALL
    SELECT 1 FROM registration_requests WHERE status='pending'
      AND (LOWER(email)=LOWER($1) OR LOWER(username)=LOWER($2))
    LIMIT 1
  `, [email, username]);
  if (duplicate.rowCount) {
    console.warn('[register] rejected duplicate account/request');
    return res.status(409).json({ error: 'An account or pending request already uses that email or username.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await query(`
    INSERT INTO registration_requests(username,first_name,last_name,email,password_hash,requested_role_id,reason,project_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
  `, [username, firstName, lastName, email, passwordHash, role.rows[0].id, reason, projectId]);
  console.info('[register] request created', { usernameLength, projectId });
  res.status(201).json({ message: 'Request submitted. You can sign in after an administrator approves it.' });
}));

// This POST /login callback handles registration, sign-in, and session lookup; server.js mounts it under /api/auth.
router.post('/login', asyncRoute(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const { rows } = await query(`
    SELECT u.id,u.username,u.first_name AS "firstName",u.last_name AS "lastName",
      COALESCE(NULLIF(u.full_name,''),concat_ws(' ',u.first_name,u.last_name),u.username) AS name,
      u.email,u.role_id AS "roleId",r.name AS "roleName",u.active,
      CASE WHEN u.active THEN 'ACTIVE' ELSE 'DISABLED' END AS status,
      u.created_at AS "createdAt",u.updated_at AS "updatedAt",u.password_hash
    FROM users u JOIN roles r ON r.id=u.role_id WHERE LOWER(u.email)=LOWER($1)
  `, [email]);
  const user = rows[0];
  if (!user || !user.active || !(await bcrypt.compare(password, user.password_hash))) {
    console.warn('[login] rejected credentials');
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  const permissions = await query(`
    SELECT p.key FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id
    WHERE rp.role_id=$1 ORDER BY p.key
  `, [user.roleId]);
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET || 'development-only-secret', { expiresIn: '8h' });
  delete user.password_hash;
  console.info('[login] signed in', { userId: user.id });
  res.json({ token, user, permissions: permissions.rows.map((p) => p.key) });
}));

// This GET /me callback handles registration, sign-in, and session lookup; server.js mounts it under /api/auth.
router.get('/me', auth, asyncRoute(async (req, res) => {
  const { rows } = await query(safeUserQuery + ' WHERE u.id=$1 AND u.active=TRUE', [req.auth.sub]);
  if (!rows[0]) return res.status(401).json({ error: 'Account unavailable.' });
  const permissionRows = await query(`
    SELECT p.key FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id
    JOIN users u ON u.role_id=rp.role_id WHERE u.id=$1
  `, [req.auth.sub]);
  res.json({ user: rows[0], permissions: permissionRows.rows.map((row) => row.key) });
}));

export default router;
