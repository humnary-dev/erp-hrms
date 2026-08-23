-- Pre-auth cross-tenant email lookup, for the "email + password, no org field" login flow
-- (internal/logic/auth's ResolveOrgs). `users` carries FORCE ROW LEVEL SECURITY scoped to
-- app.current_tenant (000020_rls_policies.up.sql) specifically so no query can ever see rows
-- across tenants — correct for every other endpoint, but it means "which org(s) is this email
-- in" cannot be answered by querying `users` directly before a tenant is known.
--
-- This table is a narrow, deliberate exception: a denormalized (user_id, email, tenant_id,
-- is_active) mirror of `users`, excluded from RLS the same way `tenants` itself is (it isn't
-- tenant data, it's the index that lets a pre-auth request find its tenant). It exposes nothing
-- beyond "this email has an account in these org(s)" — no password hash, no role, no other PII.
CREATE TABLE user_tenant_lookup (
  user_id    UUID          PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email      VARCHAR(120)  NOT NULL,
  tenant_id  UUID          NOT NULL REFERENCES tenants(id),
  is_active  BOOLEAN       NOT NULL
);

CREATE INDEX idx_user_tenant_lookup_email ON user_tenant_lookup(email);

-- Kept in sync by trigger rather than maintained at the application layer so it can never drift
-- from `users` regardless of which code path writes there (seed scripts, future admin tooling,
-- etc). SECURITY DEFINER + fixed search_path: this function must run with the privileges to write
-- a table that the restricted runtime app role's own RLS-scoped session normally couldn't reach
-- uniformly across tenants, and a fixed search_path avoids the classic SECURITY DEFINER
-- search-path hijack.
CREATE OR REPLACE FUNCTION sync_user_tenant_lookup() RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO user_tenant_lookup (user_id, email, tenant_id, is_active)
  VALUES (NEW.id, NEW.email, NEW.tenant_id, NEW.is_active)
  ON CONFLICT (user_id) DO UPDATE
    SET email = EXCLUDED.email, tenant_id = EXCLUDED.tenant_id, is_active = EXCLUDED.is_active;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users_sync_tenant_lookup
AFTER INSERT OR UPDATE OF email, tenant_id, is_active ON users
FOR EACH ROW EXECUTE FUNCTION sync_user_tenant_lookup();

-- One-time backfill for rows that existed before this migration. Deletion is handled by the FK's
-- ON DELETE CASCADE above, not a trigger.
INSERT INTO user_tenant_lookup (user_id, email, tenant_id, is_active)
SELECT id, email, tenant_id, is_active FROM users
ON CONFLICT (user_id) DO NOTHING;
