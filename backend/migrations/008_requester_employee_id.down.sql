-- Purpose: Rollback migration 008_requester_employee_id.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DROP INDEX IF EXISTS requester_profiles_employee_id_key;
ALTER TABLE requester_profiles DROP COLUMN IF EXISTS employee_id;

COMMIT;
