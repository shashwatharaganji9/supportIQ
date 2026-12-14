DO $$
BEGIN
  RAISE EXCEPTION 'Role consolidation cannot be reversed safely after users and requests have been assigned to canonical roles. Restore a database backup if rollback is required.';
END;
$$ LANGUAGE plpgsql;
