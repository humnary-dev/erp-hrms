DROP POLICY IF EXISTS tbl_training_participant_tenant_isolation ON tbl_training_participant;
DROP POLICY IF EXISTS tbl_training_session_tenant_isolation ON tbl_training_session;
DROP POLICY IF EXISTS tbl_training_programme_tenant_isolation ON tbl_training_programme;

DROP TABLE IF EXISTS tbl_training_participant;
DROP TABLE IF EXISTS tbl_training_session;
DROP TABLE IF EXISTS tbl_training_programme;
