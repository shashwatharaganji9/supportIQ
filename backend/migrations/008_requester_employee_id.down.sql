BEGIN;

DROP INDEX IF EXISTS requester_profiles_employee_id_key;
ALTER TABLE requester_profiles DROP COLUMN IF EXISTS employee_id;

COMMIT;
