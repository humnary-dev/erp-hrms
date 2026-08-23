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
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
