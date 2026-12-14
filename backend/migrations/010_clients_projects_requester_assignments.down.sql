-- Purpose: Rollback migration 010_clients_projects_requester_assignments.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE key IN ('clients.read','clients.write','projects.read','projects.write'));
DELETE FROM permissions WHERE key IN ('clients.read','clients.write','projects.read','projects.write');
DROP TABLE IF EXISTS requester_projects;
ALTER TABLE registration_requests DROP COLUMN IF EXISTS project_id;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS clients;
ALTER TABLE registration_requests DROP COLUMN IF EXISTS first_name, DROP COLUMN IF EXISTS last_name;
ALTER TABLE users DROP COLUMN IF EXISTS first_name, DROP COLUMN IF EXISTS last_name, DROP COLUMN IF EXISTS updated_at;
COMMIT;
