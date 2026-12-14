-- Purpose: Rollback migration 006_registration_approval.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DROP TABLE registration_requests;
DROP INDEX users_username_lower_key;
DROP INDEX users_email_lower_key;
ALTER TABLE roles DROP COLUMN self_service_selectable;
ALTER TABLE users RENAME COLUMN username TO name;

COMMIT;
