-- Pool-tier tenant isolation via Postgres RLS — see docs/MULTI_TENANCY.md for the full rationale.
-- Every table below carries tenant_id; `tenants` itself is excluded (it IS the tenant, not scoped to
-- one), and `tbl_nationality` is excluded because it's a deliberately global reference list
-- (docs/DECISIONS.md §2), not tenant data.
--
-- FORCE ROW LEVEL SECURITY matters as much as ENABLE here: without it, the table owner (the role
-- migrations run as, which in a naive setup is also the role the app connects as) bypasses RLS
-- entirely. The application's runtime DB role must be a *different*, non-owner role for this to be a
-- real boundary — that role is created by the tenant provisioning pipeline
-- (infra/INFRA-01_SaaS_MultiTenant_Architecture.md §3.1 Step 4), not by this migration, since the
-- role name/credentials are per-environment.
--
-- current_setting('app.current_tenant', true) — the `true` makes an unset session var return NULL
-- rather than error, so a connection that forgot `SET LOCAL app.current_tenant = ...` (Phase 2
-- tenant resolution middleware) fails closed: `tenant_id = NULL` matches no rows, rather than the
-- policy erroring in a way that might get swallowed somewhere upstream.

DO $$
DECLARE
  t text;
  tenant_tables text[] := ARRAY[
    'users', 'plants', 'departments', 'production_lines', 'cost_centers',
    'tbl_employment_contract', 'employees',
    'employee_code_config', 'employee_code_counters', 'employee_code_history',
    'position_history',
    'tbl_payment_setting', 'tbl_company_payment_setting', 'tbl_employee_payment_setting',
    'employee_bank_accounts', 'employee_documents', 'employee_disciplinary_records', 'employee_audit_log',
    'tbl_termination', 'tbl_shift', 'tbl_union', 'tbl_employee_union', 'tbl_employee_family',
    'tbl_position', 'tbl_skill', 'tbl_employee_job_history', 'tbl_grade', 'tbl_employee_contract',
    'profile_setting', 'tbl_leave_type', 'employee_work_accommodations'
  ];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I '
      'USING (tenant_id = current_setting(''app.current_tenant'', true)::uuid) '
      'WITH CHECK (tenant_id = current_setting(''app.current_tenant'', true)::uuid)',
      t
    );
  END LOOP;
END $$;
