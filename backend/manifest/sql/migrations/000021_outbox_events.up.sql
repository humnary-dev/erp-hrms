-- Transactional outbox (Phase 2 cross-cutting infra, todo line "Outbound event publisher" §7).
-- Not one of the original 32 tables — added here because the outbox pattern requires the event
-- row to be written in the *same* DB transaction as the business write (employees INSERT, position
-- change, termination, etc.), so it needs a real table, not just a message-bus publish call.
--
-- tenant_id is included (and this table is RLS-scoped, see the ALTER below) even though the relay
-- worker itself connects with an elevated role that bypasses RLS to drain all tenants' events —
-- keeping tenant_id here still lets any tenant-scoped debugging query use the same RLS session
-- convention as every other table.

CREATE TABLE outbox_events (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id),
  event_name      VARCHAR(60)   NOT NULL,
  -- EMPLOYEE_CREATED / EMPLOYEE_UPDATED / EMPLOYEE_POSITION_CHANGED / EMPLOYEE_CODE_CHANGED /
  -- EMPLOYEE_TERMINATED / EMPLOYEE_REINSTATED / BANK_ACCOUNT_CHANGED /
  -- DISCIPLINARY_RECORD_CREATED / DISCIPLINARY_RECORD_RESOLVED (§7 — 9 events)
  event_version   SMALLINT      NOT NULL DEFAULT 1,
  aggregate_id    UUID          NOT NULL,  -- the employees.id (or other aggregate root) the event is about
  payload         JSONB         NOT NULL,
  occurred_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  published_at    TIMESTAMPTZ,             -- NULL = not yet relayed
  publish_attempts SMALLINT     NOT NULL DEFAULT 0,
  last_error      TEXT
);

-- Relay worker polls this: unpublished rows, oldest first. Partial index keeps it small as the
-- table grows, since published rows vastly outnumber pending ones in steady state.
CREATE INDEX idx_outbox_unpublished ON outbox_events(occurred_at) WHERE published_at IS NULL;
CREATE INDEX idx_outbox_tenant ON outbox_events(tenant_id);

ALTER TABLE outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON outbox_events
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant', true)::uuid);
