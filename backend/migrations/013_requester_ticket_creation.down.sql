-- Purpose: Reverses the requester ticket tables, ticket number sequence, and ticket permissions.
-- Called by: A developer applying a rollback manually in a development database.
BEGIN;

DELETE FROM role_permissions
WHERE permission_id IN (SELECT id FROM permissions WHERE key IN ('tickets.create', 'tickets.read'));
DELETE FROM permissions WHERE key IN ('tickets.create', 'tickets.read');
DROP TABLE IF EXISTS ticket_history;
DROP TABLE IF EXISTS tickets;
DROP SEQUENCE IF EXISTS support_ticket_number_seq;

COMMIT;
