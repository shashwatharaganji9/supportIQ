"""Purpose: Applies ordered SQL migrations using the shared ledger and PostgreSQL advisory lock.

Called by: Called by FastAPI startup or directly as a Python module.
"""
import re
from pathlib import Path
from typing import List, Set

import psycopg
from psycopg.rows import dict_row

from app.core.config import BACKEND_DIRECTORY, settings

MIGRATIONS_DIRECTORY = BACKEND_DIRECTORY / "migrations"
ADVISORY_LOCK_ID = 72419031


# Does: Converts the configured database URL to the psycopg connection format. Used by run_migrations.
def _database_url() -> str:
    url = settings.database_url
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


# Does: Detects migrations already represented by a pre-ledger schema. Used before applying pending migration files.
def _baseline_existing_schema(connection: psycopg.Connection) -> Set[str]:
    """Record legacy schemas that were installed manually before the ledger existed."""
    result = connection.execute(
        """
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
        """
    ).fetchone()

    if result["roles"] != result["permissions"]:
        raise RuntimeError("Found a partial roles/permissions schema without migration history.")
    if result["role_permissions"] and not result["roles"]:
        raise RuntimeError("Found role_permissions without roles and permissions.")
    if result["users"] and (not result["roles"] or not result["users_role_id_idx"]):
        raise RuntimeError("Found an incomplete users schema without migration history.")

    migrations = sorted(MIGRATIONS_DIRECTORY.glob("[0-9]*_*.up.sql"))
    adopted: Set[str] = set()
    already_present = (result["roles"], result["role_permissions"], result["users"])
    for index, exists in enumerate(already_present):
        if exists and index < len(migrations):
            adopted.add(migrations[index].name)

    has_uuid_schema = (
        result["roles_id_type"] == "uuid"
        and result["permissions_id_type"] == "uuid"
        and result["role_permissions_role_id_type"] == "uuid"
        and result["role_permissions_permission_id_type"] == "uuid"
        and result["users_id_type"] == "uuid"
        and result["users_role_id_type"] == "uuid"
    )
    has_mixed_id_schema = (
        result["roles_id_type"] == "bigint"
        and result["permissions_id_type"] == "bigint"
        and result["role_permissions_id_type"] == "bigint"
        and result["role_permissions_role_id_type"] == "bigint"
        and result["role_permissions_permission_id_type"] == "bigint"
        and result["users_id_type"] == "uuid"
        and result["users_role_id_type"] == "bigint"
    )
    prefixes: List[str] = ["004_", "005_"] if has_mixed_id_schema else ["004_"] if has_uuid_schema else []
    if result["registration_requests"] and result["users_username_type"] == "character varying" and result["role_self_service_type"] == "boolean":
        prefixes.append("006_")
    for prefix in prefixes:
        match = next((item.name for item in migrations if item.name.startswith(prefix)), None)
        if match:
            adopted.add(match)
    return adopted


# Does: Applies pending SQL migrations while holding a PostgreSQL advisory lock. Called by FastAPI startup and the module command.
def run_migrations() -> None:
    migration_files = sorted(
        path for path in MIGRATIONS_DIRECTORY.iterdir()
        if re.match(r"^\d+_.+\.up\.sql$", path.name)
    )
    with psycopg.connect(_database_url(), row_factory=dict_row) as connection:
        connection.execute("SELECT pg_advisory_lock(%s)", (ADVISORY_LOCK_ID,))
        connection.commit()
        try:
            connection.execute(
                """CREATE TABLE IF NOT EXISTS support_iq_migrations (
                     filename TEXT PRIMARY KEY,
                     applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                   )"""
            )
            connection.commit()

            applied: Set[str] = {
                row["filename"]
                for row in connection.execute("SELECT filename FROM support_iq_migrations").fetchall()
            }
            connection.commit()

            if not applied:
                adopted = _baseline_existing_schema(connection)
                for filename in sorted(adopted):
                    connection.execute(
                        "INSERT INTO support_iq_migrations(filename) VALUES (%s) ON CONFLICT DO NOTHING",
                        (filename,),
                    )
                    print("Recorded existing migration:", filename)
                connection.commit()
                applied.update(adopted)

            for migration in migration_files:
                if migration.name in applied:
                    continue
                source = migration.read_text(encoding="utf-8-sig")
                # Skip optional leading description comments before the migration transaction.
                sql = re.sub(r"^(?:\s*--[^\r\n]*(?:\r?\n|$))*\s*BEGIN\s*;\s*", "", source, flags=re.IGNORECASE)
                sql = re.sub(r"\s*COMMIT\s*;\s*$", "", sql, flags=re.IGNORECASE).strip()
                with connection.transaction():
                    connection.execute(sql)
                    connection.execute(
                        "INSERT INTO support_iq_migrations(filename) VALUES (%s)",
                        (migration.name,),
                    )
                print("Applied migration:", migration.name)

            print("Database migrations are up to date.")
        finally:
            connection.rollback()
            connection.execute("SELECT pg_advisory_unlock(%s)", (ADVISORY_LOCK_ID,))
            connection.commit()


if __name__ == "__main__":
    run_migrations()
