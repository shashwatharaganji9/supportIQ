-- Purpose: Forward migration 009_consolidate_builtin_roles.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

DO $$
DECLARE
  canonical_admin_id BIGINT;
  legacy_admin_id BIGINT;
  canonical_requester_id BIGINT;
  legacy_requester_id BIGINT;
BEGIN
  SELECT id INTO canonical_admin_id FROM roles WHERE name = 'ADMIN';
  SELECT id INTO legacy_admin_id FROM roles WHERE name = 'Administrator';
  SELECT id INTO canonical_requester_id FROM roles WHERE name = 'REQUESTER';
  SELECT id INTO legacy_requester_id FROM roles WHERE name = 'Requester';

  IF canonical_admin_id IS NULL OR canonical_requester_id IS NULL THEN
    RAISE EXCEPTION 'Canonical ADMIN and REQUESTER roles must exist before role consolidation.';
  END IF;

  IF legacy_admin_id IS NOT NULL THEN
    INSERT INTO role_permissions(role_id, permission_id)
    SELECT canonical_admin_id, permission_id
    FROM role_permissions
    WHERE role_id = legacy_admin_id
    ON CONFLICT (role_id, permission_id) DO NOTHING;
    UPDATE users SET role_id = canonical_admin_id WHERE role_id = legacy_admin_id;
    UPDATE registration_requests SET requested_role_id = canonical_admin_id
      WHERE requested_role_id = legacy_admin_id;
    DELETE FROM role_permissions WHERE role_id = legacy_admin_id;
    DELETE FROM roles WHERE id = legacy_admin_id;
  END IF;

  IF legacy_requester_id IS NOT NULL THEN
    INSERT INTO role_permissions(role_id, permission_id)
    SELECT canonical_requester_id, permission_id
    FROM role_permissions
    WHERE role_id = legacy_requester_id
    ON CONFLICT (role_id, permission_id) DO NOTHING;
    UPDATE users SET role_id = canonical_requester_id WHERE role_id = legacy_requester_id;
    UPDATE registration_requests SET requested_role_id = canonical_requester_id
      WHERE requested_role_id = legacy_requester_id;
    DELETE FROM role_permissions WHERE role_id = legacy_requester_id;
    DELETE FROM roles WHERE id = legacy_requester_id;
  END IF;

  -- Preserve the existing public Requester registration workflow.
  UPDATE roles SET self_service_selectable = TRUE WHERE id = canonical_requester_id;
END;
$$ LANGUAGE plpgsql;

COMMIT;
