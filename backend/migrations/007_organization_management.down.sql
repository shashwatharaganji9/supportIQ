-- Purpose: Rollback migration 007_organization_management.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DROP TRIGGER IF EXISTS users_create_role_profile_after_insert ON users;
DROP FUNCTION IF EXISTS support_iq_create_role_profile();
DROP TRIGGER IF EXISTS users_set_full_name_before_insert ON users;
DROP FUNCTION IF EXISTS support_iq_set_full_name();

DROP TABLE IF EXISTS engineer_skills;
DROP TABLE IF EXISTS department_members;
DROP TABLE IF EXISTS department_managers;
DROP TABLE IF EXISTS support_departments;
DROP TABLE IF EXISTS engineer_profiles;
DROP TABLE IF EXISTS manager_profiles;
DROP TABLE IF EXISTS requester_profiles;

DELETE FROM role_permissions
WHERE role_id IN (SELECT id FROM roles WHERE name IN ('ADMIN', 'MANAGER', 'ENGINEER', 'REQUESTER'));
DELETE FROM permissions WHERE key IN (
  'organization.read', 'departments.read', 'departments.write',
  'manager_assignments.write', 'department_members.read',
  'department_members.write', 'engineer_skills.write', 'profiles.read'
);
DELETE FROM roles WHERE name IN ('ADMIN', 'MANAGER', 'ENGINEER', 'REQUESTER');
ALTER TABLE users DROP COLUMN IF EXISTS full_name;

COMMIT;
