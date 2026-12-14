-- Purpose: Forward migration 008_requester_employee_id.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

ALTER TABLE requester_profiles
  ADD COLUMN employee_id VARCHAR(80);

CREATE UNIQUE INDEX requester_profiles_employee_id_key
  ON requester_profiles(employee_id)
  WHERE employee_id IS NOT NULL;

COMMIT;
