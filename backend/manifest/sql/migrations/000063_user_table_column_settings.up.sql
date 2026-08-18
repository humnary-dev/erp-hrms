-- Migration 000063: User Table Column Settings & Visibility Preferences
CREATE TABLE tbl_user_table_setting (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  user_id         UUID         NOT NULL REFERENCES users(id),
  table_key       VARCHAR(60)  NOT NULL,
  visible_columns JSONB        NOT NULL DEFAULT '[]'::jsonb,
  hidden_columns  JSONB        NOT NULL DEFAULT '[]'::jsonb,
  column_order    JSONB        NOT NULL DEFAULT '[]'::jsonb,
  page_size       INT          NOT NULL DEFAULT 50,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT uq_user_table_setting UNIQUE (tenant_id, user_id, table_key)
);

CREATE INDEX idx_user_table_setting_lookup ON tbl_user_table_setting(tenant_id, user_id, table_key);
