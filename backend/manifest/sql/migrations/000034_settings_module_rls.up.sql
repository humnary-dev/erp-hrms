-- Migration 000030 created the 7 Settings Module payroll-policy tables (todos/Settings_Module_backend.md
-- Phase 1) with the comment "none need RLS exemption (all tenant-scoped)", but never actually enabled
-- RLS on them — 000020_rls_policies.up.sql's tenant_tables array predates these tables and was never
-- extended, so every one of these tables has been readable/writable across tenants at the DB level,
-- relying solely on internal/logic/settings's application-level `WHERE tenant_id = ...` filters as the
-- only isolation boundary. Backfilling the same per-table pattern 000021 onward migrations use (see
-- e.g. 000031_plant_registration.up.sql) instead of editing 000020's already-applied DO $$ loop.

DO $$
DECLARE
  t text;
  settings_tables text[] := ARRAY[
    'annual_leave_payment_setting', 'annual_leave_entitle_setting', 'seniority_bonus_setting',
    'salary_tax_setting', 'maternity_leave_payment_setting', 'contract_severance_setting',
    'seniority_payment_setting'
  ];
BEGIN
  FOREACH t IN ARRAY settings_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_tenant_isolation', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I '
      'FOR ALL '
      'USING (tenant_id = current_setting(''app.current_tenant'', true)::uuid) '
      'WITH CHECK (tenant_id = current_setting(''app.current_tenant'', true)::uuid)',
      t || '_tenant_isolation', t
    );
  END LOOP;
END $$;
