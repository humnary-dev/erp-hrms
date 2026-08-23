ALTER TABLE tbl_template
  ADD COLUMN employment_contract_id UUID REFERENCES tbl_employment_contract(id);
