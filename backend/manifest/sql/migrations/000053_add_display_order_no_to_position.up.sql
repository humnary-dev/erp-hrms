ALTER TABLE tbl_position
  ADD COLUMN IF NOT EXISTS display_order_no INTEGER NOT NULL DEFAULT 0;

-- Backfill existing positions ordered alphabetically (their current default sort)
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY name ASC) AS rn
  FROM tbl_position
)
UPDATE tbl_position
SET display_order_no = ranked.rn
FROM ranked
WHERE tbl_position.id = ranked.id;
