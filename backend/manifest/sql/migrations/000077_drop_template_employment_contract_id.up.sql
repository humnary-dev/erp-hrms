-- A CONTRACT-type template is now a standalone document, not tied to any one employment contract
-- type at upload time — which template a contract type's Print action uses is configured the
-- other way around, via tbl_employment_contract.template_id (migration 000075), not by this
-- column. Every CONTRACT upload is a brand-new template row; only TERMINATION_LETTER uploads still
-- supersede by (type, termination_type), which never used this column anyway.
ALTER TABLE tbl_template DROP COLUMN employment_contract_id;
