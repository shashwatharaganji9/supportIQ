-- Purpose: Forward migration 002_create_role_permissions.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

CREATE TABLE role_permissions (
  role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id BIGINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

COMMIT;
