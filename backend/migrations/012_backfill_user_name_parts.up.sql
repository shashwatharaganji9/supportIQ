-- Purpose: Forward migration 012_backfill_user_name_parts.
-- Called by: backend/src/migrate.js or backend/app/migrate.py when the migration is pending.
BEGIN;
UPDATE users
SET first_name = COALESCE(NULLIF(split_part(BTRIM(COALESCE(full_name, '')), ' ', 1), ''), username),
    last_name = CASE
      WHEN POSITION(' ' IN BTRIM(COALESCE(full_name, ''))) > 0
        THEN NULLIF(BTRIM(SUBSTRING(BTRIM(full_name) FROM POSITION(' ' IN BTRIM(full_name)) + 1)), '')
      ELSE NULL
    END;
COMMIT;
