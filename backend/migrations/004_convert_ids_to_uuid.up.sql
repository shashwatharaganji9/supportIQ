-- Purpose: Forward migration 004_convert_ids_to_uuid.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;

-- Build new UUID identifiers and matching references before replacing the
-- existing BIGSERIAL/BIGINT columns. gen_random_uuid() creates UUIDv4 values.
ALTER TABLE roles ADD COLUMN uuid_id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE permissions ADD COLUMN uuid_id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE role_permissions ADD COLUMN role_uuid UUID;
ALTER TABLE role_permissions ADD COLUMN permission_uuid UUID;
ALTER TABLE users ADD COLUMN uuid_id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE users ADD COLUMN role_uuid UUID;

UPDATE role_permissions rp
SET role_uuid = r.uuid_id
FROM roles r
WHERE r.id = rp.role_id;

UPDATE role_permissions rp
SET permission_uuid = p.uuid_id
FROM permissions p
WHERE p.id = rp.permission_id;

UPDATE users u
SET role_uuid = r.uuid_id
FROM roles r
WHERE r.id = u.role_id;

ALTER TABLE role_permissions ALTER COLUMN role_uuid SET NOT NULL;
ALTER TABLE role_permissions ALTER COLUMN permission_uuid SET NOT NULL;
ALTER TABLE users ALTER COLUMN role_uuid SET NOT NULL;

ALTER TABLE role_permissions DROP CONSTRAINT role_permissions_role_id_fkey;
ALTER TABLE role_permissions DROP CONSTRAINT role_permissions_permission_id_fkey;
ALTER TABLE users DROP CONSTRAINT users_role_id_fkey;
DROP INDEX users_role_id_idx;

ALTER TABLE role_permissions DROP CONSTRAINT role_permissions_pkey;
ALTER TABLE roles DROP CONSTRAINT roles_pkey;
ALTER TABLE permissions DROP CONSTRAINT permissions_pkey;
ALTER TABLE users DROP CONSTRAINT users_pkey;

ALTER TABLE role_permissions DROP COLUMN role_id;
ALTER TABLE role_permissions DROP COLUMN permission_id;
ALTER TABLE users DROP COLUMN role_id;
ALTER TABLE roles DROP COLUMN id;
ALTER TABLE permissions DROP COLUMN id;
ALTER TABLE users DROP COLUMN id;

ALTER TABLE roles RENAME COLUMN uuid_id TO id;
ALTER TABLE permissions RENAME COLUMN uuid_id TO id;
ALTER TABLE role_permissions RENAME COLUMN role_uuid TO role_id;
ALTER TABLE role_permissions RENAME COLUMN permission_uuid TO permission_id;
ALTER TABLE users RENAME COLUMN uuid_id TO id;
ALTER TABLE users RENAME COLUMN role_uuid TO role_id;

ALTER TABLE roles ADD CONSTRAINT roles_pkey PRIMARY KEY (id);
ALTER TABLE permissions ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);
ALTER TABLE role_permissions ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);
ALTER TABLE users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE role_permissions ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE;
ALTER TABLE role_permissions ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE;
ALTER TABLE users ADD CONSTRAINT users_role_id_fkey FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT;
CREATE INDEX users_role_id_idx ON users(role_id);

COMMIT;
