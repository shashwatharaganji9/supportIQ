/**
 * Purpose: Creates the shared PostgreSQL connection pool and parameterized query helper for Express routes.
 * Called by: Imported by API routes, middleware, server startup, and the migration runner.
 */
import pg from 'pg';
const { Pool } = pg;

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
/** Does: runs a parameterized query on the shared PostgreSQL pool. Used by: called by the UI component or another helper in this file; see the file header for the route or startup entry point. */
export const query = (text, params) => pool.query(text, params);
