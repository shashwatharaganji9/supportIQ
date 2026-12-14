-- Purpose: Rollback migration 001_create_roles_and_permissions.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DROP TABLE permissions;
DROP TABLE roles;

COMMIT;
