-- Migration 000065: In-app notification center — per-tenant, editable "which role gets notified
-- for which transaction" routing (notification_rule_setting) plus the resolved per-recipient
-- notifications themselves (tbl_notification). See
-- todos/Notification_Center_Role_Routing_backend_frontend.md for the design.

CREATE TABLE notification_rule_setting (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID         NOT NULL REFERENCES tenants(id),
  event_name  VARCHAR(60)  NOT NULL,
  role        VARCHAR(30)  NOT NULL,
  is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by  UUID         REFERENCES users(id),
  UNIQUE (tenant_id, event_name, role)
);

CREATE INDEX idx_notification_rule_tenant_event ON notification_rule_setting(tenant_id, event_name) WHERE is_active;

CREATE TABLE tbl_notification (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id),
  recipient_user_id UUID         NOT NULL REFERENCES users(id),
  event_name        VARCHAR(60)  NOT NULL,
  title             VARCHAR(160) NOT NULL,
  body              TEXT,
  aggregate_id      UUID,
  actor_user_id     UUID         REFERENCES users(id),
  read_at           TIMESTAMPTZ,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_notification_recipient ON tbl_notification(tenant_id, recipient_user_id, created_at DESC);
CREATE INDEX idx_notification_recipient_unread ON tbl_notification(tenant_id, recipient_user_id) WHERE read_at IS NULL;

-- Seed a sensible starting rule set per tenant for the 9 events this backend already publishes —
-- HR can remark/edit these afterward via the settings UI, this is just a default, not a fixed rule.
INSERT INTO notification_rule_setting (tenant_id, event_name, role)
SELECT t.id, e.event_name, e.role
FROM tenants t
CROSS JOIN (VALUES
  ('EMPLOYEE_CREATED',              'HR_ADMIN'),
  ('EMPLOYEE_UPDATED',              'HR_ADMIN'),
  ('EMPLOYEE_POSITION_CHANGED',     'HR_ADMIN'),
  ('EMPLOYEE_CODE_CHANGED',         'HR_ADMIN'),
  ('EMPLOYEE_TERMINATED',           'HR_ADMIN'),
  ('EMPLOYEE_TERMINATED',           'PAYROLL_MANAGER'),
  ('EMPLOYEE_REINSTATED',           'HR_ADMIN'),
  ('BANK_ACCOUNT_CHANGED',          'PAYROLL_MANAGER'),
  ('DISCIPLINARY_RECORD_CREATED',   'HR_ADMIN'),
  ('DISCIPLINARY_RECORD_RESOLVED',  'HR_ADMIN')
) AS e(event_name, role)
ON CONFLICT (tenant_id, event_name, role) DO NOTHING;
