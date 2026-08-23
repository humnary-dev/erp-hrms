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
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_tenant_isolation', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
