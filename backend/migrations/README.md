<!-- Purpose: Explains how the numbered PostgreSQL migrations are applied and tracked. Read before creating, applying, or rolling back a migration. -->

# PostgreSQL migrations

Migration files are ordered by their numeric prefix. The backend migration runner applies pending `.up.sql` files in ascending order and records them in the `support_iq_migrations` metadata table. Keep this directory in Git so each environment receives the same schema changes.

From the backend directory, you can run migrations explicitly:

```powershell
npm run db:migrate
```

`npm run dev` and `npm start` run pending migrations automatically before starting the API. PostgreSQL service restarts preserve the schema and data, so already-recorded migrations are skipped. If you drop and recreate the database, the empty database receives all migrations the next time you start the backend. Do not reapply or edit a migration already recorded in a shared database. If a development migration must be rolled back, apply its matching `.down.sql` in reverse order, then remove that filename from `support_iq_migrations` before restarting the backend. A later schema change should be a new numbered migration.

The first three migration pairs create the initial RBAC tables. Migration 004 records the intermediate UUID conversion, and migration 005 establishes the selected identifier model: `users.id` is UUID; `roles.id`, `permissions.id`, and `role_permissions.id` are BIGINT identity values. Role references are BIGINT foreign keys, and the role-permission pair has a uniqueness constraint. Migration 006 adds self-service role selection, usernames, and the registration approval queue. Migration 007 adds organizational profiles, departments, manager/member assignments, engineer skills, and canonical `ADMIN`, `MANAGER`, `ENGINEER`, and `REQUESTER` roles. Migration 008 adds an optional, unique employee ID to the existing `requester_profiles` table. Migration 009 merges legacy `Administrator` and `Requester` rows into their canonical roles while retaining user, registration, and permission references. This data consolidation cannot be automatically reversed safely. Pending applicants are stored in `registration_requests`; approval creates a `users` record, while rejection clears the pending password hash. Both the Express migration runner and FastAPI migration runner use the same `support_iq_migrations` metadata table and PostgreSQL advisory lock. No separate demo-data tables are created.

Migrations 004 and 005 can be rolled back for development, but these rollbacks generate new identifiers rather than restoring prior IDs. The 006 rollback drops the registration request queue. Use these rollbacks only in development when nothing outside this database depends on the current identifiers or request history.
