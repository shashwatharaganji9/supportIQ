-- Purpose: Restores the Phase 1 ticket permissions to Admin if migration 014 is manually rolled back.
-- Called by: A developer applying a rollback manually in a development database.
BEGIN;

INSERT INTO role_permissions(role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'ADMIN' AND p.key IN ('tickets.create', 'tickets.read')
ON CONFLICT (role_id, permission_id) DO NOTHING;

COMMIT;
