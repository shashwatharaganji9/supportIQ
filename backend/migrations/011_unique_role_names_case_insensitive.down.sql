-- Purpose: Rollback migration 011_unique_role_names_case_insensitive.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;
DROP INDEX IF EXISTS roles_name_normalized_key;
COMMIT;
