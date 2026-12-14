-- Purpose: Rollback migration 009_consolidate_builtin_roles.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
DO $$
BEGIN
  RAISE EXCEPTION 'Role consolidation cannot be reversed safely after users and requests have been assigned to canonical roles. Restore a database backup if rollback is required.';
END;
$$ LANGUAGE plpgsql;
