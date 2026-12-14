-- Purpose: Rollback migration 002_create_role_permissions.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DROP TABLE role_permissions;

COMMIT;
