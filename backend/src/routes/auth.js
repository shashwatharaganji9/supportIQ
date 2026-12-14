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

router.post('/register', asyncRoute(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const roleId = String(req.body?.roleId || '');
  const reason = String(req.body?.reason || '').trim();
  const usernameLength = Array.from(username).length;

  if (usernameLength < 3 || usernameLength > 80 || /[\u0000-\u001f\u007f]/u.test(username)) {
    console.warn('[register] rejected username length/content', { usernameLength });
    return res.status(400).json({ error: 'Username must be between 3 and 80 characters.' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 255) {
    console.warn('[register] rejected invalid email');
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (password.length < 10 || password.length > 200) {
    console.warn('[register] rejected password length', { passwordLength: password.length });
    return res.status(400).json({ error: 'Password must be at least 10 characters.' });
  }
  if (!roleId) {
    console.warn('[register] rejected request without role');
    return res.status(400).json({ error: 'Choose a role to request.' });
  }
  if (reason.length < 10 || reason.length > 1000) {
    console.warn('[register] rejected reason length', { reasonLength: reason.length });
    return res.status(400).json({ error: 'Explain why you need access in 10 to 1000 characters.' });
  }

  const role = await query(`
    SELECT r.id FROM roles r
    WHERE r.id=$1 AND r.self_service_selectable=TRUE
      AND NOT EXISTS (
        SELECT 1 FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id
        WHERE rp.role_id=r.id AND p.key=ANY($2::text[])
      )
  `, [roleId, protectedSelfServicePermissions]);
  if (!role.rowCount) {
    console.warn('[register] rejected unavailable or restricted role', { roleId });
    return res.status(400).json({ error: 'That role is not available for self-service requests.' });
  }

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
    INSERT INTO registration_requests(username,email,password_hash,requested_role_id,reason)
    VALUES($1,$2,$3,$4,$5)
  `, [username, email, passwordHash, roleId, reason]);
  console.info('[register] request created', { usernameLength, roleId });
  res.status(201).json({ message: 'Request submitted. You can sign in after an administrator approves it.' });
}));

router.post('/login', asyncRoute(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const { rows } = await query(`
    SELECT u.id,u.username AS name,u.email,u.role_id AS "roleId",r.name AS "roleName",
      u.active,u.created_at AS "createdAt",u.password_hash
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
