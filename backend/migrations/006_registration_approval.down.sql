BEGIN;

DROP TABLE registration_requests;
DROP INDEX users_username_lower_key;
DROP INDEX users_email_lower_key;
ALTER TABLE roles DROP COLUMN self_service_selectable;
ALTER TABLE users RENAME COLUMN username TO name;

COMMIT;
