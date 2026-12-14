-- Purpose: Rollback migration 012_backfill_user_name_parts.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;
UPDATE users SET first_name=NULL,last_name=NULL;
COMMIT;
