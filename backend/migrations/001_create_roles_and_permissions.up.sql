-- Purpose: Forward migration 001_create_roles_and_permissions.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

CREATE TABLE roles (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE permissions (
  id BIGSERIAL PRIMARY KEY,
  key VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT ''
);

COMMIT;
