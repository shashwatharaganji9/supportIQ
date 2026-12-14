-- Purpose: Forward migration 006_registration_approval.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

ALTER TABLE users RENAME COLUMN name TO username;
ALTER TABLE roles ADD COLUMN self_service_selectable BOOLEAN NOT NULL DEFAULT FALSE;

-- Normalize existing usernames and make any legacy duplicates unique before
-- creating the case-insensitive unique index.
WITH normalized AS (
  SELECT id,
         COALESCE(NULLIF(LEFT(REGEXP_REPLACE(LOWER(BTRIM(username)), '[^a-z0-9._-]+', '_', 'g'), 70), ''), 'user') AS base
  FROM users
), ranked AS (
  SELECT id, base, ROW_NUMBER() OVER (PARTITION BY base ORDER BY id) AS position
  FROM normalized
)
UPDATE users u
SET username = CASE
  WHEN ranked.position = 1 THEN ranked.base
  ELSE LEFT(ranked.base, 55) || '_' || LEFT(REPLACE(u.id::TEXT, '-', ''), 16)
END
FROM ranked
WHERE ranked.id = u.id;

UPDATE users u SET username = 'admin'
WHERE LOWER(u.email) = 'admin@supportiq.local'
  AND NOT EXISTS (
    SELECT 1 FROM users other
    WHERE LOWER(other.username) = 'admin' AND other.id <> u.id
  );

CREATE UNIQUE INDEX users_username_lower_key ON users(LOWER(username));
CREATE UNIQUE INDEX users_email_lower_key ON users(LOWER(email));

CREATE TABLE registration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT,
  requested_role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT registration_request_password_state_check CHECK (
    (status = 'pending' AND password_hash IS NOT NULL)
    OR (status IN ('approved', 'rejected') AND password_hash IS NULL)
  )
);

CREATE UNIQUE INDEX registration_requests_pending_email_key
  ON registration_requests(LOWER(email)) WHERE status = 'pending';
CREATE UNIQUE INDEX registration_requests_pending_username_key
  ON registration_requests(LOWER(username)) WHERE status = 'pending';
CREATE INDEX registration_requests_status_created_idx
  ON registration_requests(status, created_at DESC);

COMMIT;
