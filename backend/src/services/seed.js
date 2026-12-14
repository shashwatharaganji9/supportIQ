/**
 * Purpose: Ensures built-in roles, permissions, and configured Admin account exist without replacing an existing account.
 * Called by: Called during Express server startup by backend/src/server.js.
 */
import bcrypt from 'bcryptjs';
import { query } from '../db.js';

const permissionSeed = [
  ['roles.read', 'View roles'], ['roles.write', 'Create, edit, and delete roles'],
  ['permissions.read', 'View permissions'], ['permissions.write', 'Create and edit permissions'],
  ['role_permissions.write', 'Assign permissions to roles'],
  ['users.read', 'View users'], ['users.write', 'Create, edit, and delete users'],
  ['registration_requests.read', 'View account registration requests'],
  ['registration_requests.review', 'Approve or reject account registration requests']
];

/** Does: Ensures built-in roles, permissions, and the configured Admin account exist without replacing an existing password. Used by: Called once by server.js before the Express API starts listening. */
export async function seedDatabase() {
  const adminRole = await query(`
    INSERT INTO roles(name,description,self_service_selectable)
    VALUES('ADMIN','Full access to manage Support IQ',FALSE)
    ON CONFLICT(name) DO UPDATE SET self_service_selectable=FALSE
    RETURNING id
  `);
  await query(`
    INSERT INTO roles(name,description,self_service_selectable)
    VALUES('REQUESTER','General user access; request permissions for this role',TRUE)
    ON CONFLICT(name) DO UPDATE SET self_service_selectable=TRUE
  `);

  for (const [key, description] of permissionSeed) {
    const permission = await query(`
      INSERT INTO permissions(key,description) VALUES($1,$2)
      ON CONFLICT(key) DO UPDATE SET description=EXCLUDED.description
      RETURNING id
    `, [key, description]);
    await query(`
      INSERT INTO role_permissions(role_id,permission_id) VALUES($1,$2)
      ON CONFLICT DO NOTHING
    `, [adminRole.rows[0].id, permission.rows[0].id]);
  }

  const email = (process.env.ADMIN_EMAIL || 'admin@supportiq.local').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const passwordHash = await bcrypt.hash(password, 12);
  await query(`
    INSERT INTO users(username,email,password_hash,role_id)
    VALUES('admin',$1,$2,$3)
    ON CONFLICT(email) DO NOTHING
  `, [email, passwordHash, adminRole.rows[0].id]);
}
