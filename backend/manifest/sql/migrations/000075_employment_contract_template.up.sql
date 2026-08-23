-- Lets an admin pin exactly which uploaded CONTRACT-type tbl_template row is "the" print template
-- for this employment contract type (Probation/FDC/UDC/...), instead of always implicitly using
-- whichever template happens to be is_current for that (type, employment_contract_id) slot.
-- NULL means "no explicit pick" — Contract History's Print action falls back to the current
-- template for the slot, same as before this column existed.
-- See todos/Document_Template_System_backend_frontend.md Task 4.
ALTER TABLE tbl_employment_contract
  ADD COLUMN template_id UUID REFERENCES tbl_template(id);
