-- Purpose: Limits Phase 1 ticket form/list permissions to Requester accounts.
-- Called by: The shared migration runners on Express or FastAPI startup.
BEGIN;

DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id
  AND rp.permission_id = p.id
  AND r.name = 'ADMIN'
  AND p.key IN ('tickets.create', 'tickets.read');

COMMIT;
