-- Purpose: Rollback migration 003_create_users.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DROP TABLE users;

COMMIT;
