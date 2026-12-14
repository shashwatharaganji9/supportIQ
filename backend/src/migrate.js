/**
 * Purpose: Finds unapplied SQL migrations, applies each transactionally, and records it in PostgreSQL.
 * Called by: Run by npm run db:migrate and automatically before npm run dev or npm start.
 */
import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(here, '../migrations');
const lockId = 72419031;

/** Does: Takes the database migration lock, applies each missing SQL file in a transaction, and records it in the migration ledger. Used by: Called by this file's command entry and npm startup hooks. */
async function runMigrations() {
  const client = await pool.connect();
  let locked = false;

  try {
    await client.query('SELECT pg_advisory_lock($1)', [lockId]);
    locked = true;
    await client.query(`
      CREATE TABLE IF NOT EXISTS support_iq_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const files = (await readdir(migrationsDir))
      .filter((name) => /^\d+_.+\.up\.sql$/.test(name))
      .sort((a, b) => a.localeCompare(b));
    const { rows } = await client.query('SELECT filename FROM support_iq_migrations');
    const applied = new Set(rows.map((row) => row.filename));

    // If the initial SQL files were already run manually in pgAdmin, record
    // their state so the runner can continue without trying to recreate tables.
    if (!applied.size) {
      const existing = await client.query(`
        SELECT
          to_regclass('public.roles') IS NOT NULL AS roles,
          to_regclass('public.permissions') IS NOT NULL AS permissions,
          to_regclass('public.role_permissions') IS NOT NULL AS role_permissions,
          to_regclass('public.users') IS NOT NULL AS users,
          to_regclass('public.users_role_id_idx') IS NOT NULL AS users_role_id_idx,
          to_regclass('public.registration_requests') IS NOT NULL AS registration_requests,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='roles' AND column_name='id') AS roles_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='permissions' AND column_name='id') AS permissions_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='role_permissions' AND column_name='id') AS role_permissions_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='role_permissions' AND column_name='role_id') AS role_permissions_role_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='role_permissions' AND column_name='permission_id') AS role_permissions_permission_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='id') AS users_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='role_id') AS users_role_id_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='username') AS users_username_type,
          (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='roles' AND column_name='self_service_selectable') AS role_self_service_type
      `);
      const state = existing.rows[0];
      if (state.roles !== state.permissions) {
        throw new Error('Found a partial roles/permissions schema without migration history. Repair or recreate this development database before continuing.');
      }
      if (state.role_permissions && !state.roles) {
        throw new Error('Found role_permissions without roles and permissions. Repair or recreate this development database before continuing.');
      }
      if (state.users && (!state.roles || !state.users_role_id_idx)) {
        throw new Error('Found an incomplete users schema without migration history. Repair or recreate this development database before continuing.');
      }

      const alreadyPresent = [state.roles, state.role_permissions, state.users];
      for (let i = 0; i < files.length; i += 1) {
        if (!alreadyPresent[i]) continue;
        await client.query('INSERT INTO support_iq_migrations(filename) VALUES ($1) ON CONFLICT DO NOTHING', [files[i]]);
        applied.add(files[i]);
        console.log(`Recorded existing migration: ${files[i]}`);
      }

      const hasUuidConversion = state.roles_id_type === 'uuid'
        && state.permissions_id_type === 'uuid'
        && state.role_permissions_role_id_type === 'uuid'
        && state.role_permissions_permission_id_type === 'uuid'
        && state.users_id_type === 'uuid'
        && state.users_role_id_type === 'uuid';
      const hasMixedIdentifierModel = state.roles_id_type === 'bigint'
        && state.permissions_id_type === 'bigint'
        && state.role_permissions_id_type === 'bigint'
        && state.role_permissions_role_id_type === 'bigint'
        && state.role_permissions_permission_id_type === 'bigint'
        && state.users_id_type === 'uuid'
        && state.users_role_id_type === 'bigint';
      const baselinePrefixes = hasMixedIdentifierModel ? ['004_', '005_'] : hasUuidConversion ? ['004_'] : [];
      for (const prefix of baselinePrefixes) {
        const filename = files.find((name) => name.startsWith(prefix));
        if (!filename) continue;
        await client.query('INSERT INTO support_iq_migrations(filename) VALUES ($1) ON CONFLICT DO NOTHING', [filename]);
        applied.add(filename);
        console.log(`Recorded existing migration: ${filename}`);
      }
      if (state.registration_requests && state.users_username_type === 'character varying' && state.role_self_service_type === 'boolean') {
        const filename = files.find((name) => name.startsWith('006_'));
        if (filename) {
          await client.query('INSERT INTO support_iq_migrations(filename) VALUES ($1) ON CONFLICT DO NOTHING', [filename]);
          applied.add(filename);
          console.log(`Recorded existing migration: ${filename}`);
        }
      }
    }

    for (const filename of files) {
      if (applied.has(filename)) continue;

      const source = await readFile(path.join(migrationsDir, filename), 'utf8');
      // Migration files can also be executed directly in pgAdmin; move their
      // outer transaction under this runner so the schema and ledger commit together.
      const sql = source
        .replace(/^\uFEFF/, '')
        // Allow the required human-readable migration header before BEGIN.
        .replace(/^(?:\s*--[^\r\n]*(?:\r?\n|$))*\s*BEGIN\s*;\s*/i, '')
        .replace(/\s*COMMIT\s*;\s*$/i, '')
        .trim();

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO support_iq_migrations(filename) VALUES ($1)', [filename]);
        await client.query('COMMIT');
        console.log(`Applied migration: ${filename}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    console.log('Database migrations are up to date.');
  } finally {
    if (locked) await client.query('SELECT pg_advisory_unlock($1)', [lockId]);
    client.release();
    await pool.end();
  }
}

runMigrations().catch((error) => {
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
});
