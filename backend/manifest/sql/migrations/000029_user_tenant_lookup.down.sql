DROP TRIGGER IF EXISTS trg_users_sync_tenant_lookup ON users;
DROP FUNCTION IF EXISTS sync_user_tenant_lookup();
DROP TABLE IF EXISTS user_tenant_lookup;
