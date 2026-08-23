ALTER TABLE tbl_skill
  ADD COLUMN IF NOT EXISTS display_order_no INTEGER NOT NULL DEFAULT 0;

-- Backfill existing skills ordered alphabetically (their current default sort)
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY name ASC) AS rn
  FROM tbl_skill
)
UPDATE tbl_skill
SET display_order_no = ranked.rn
FROM ranked
WHERE tbl_skill.id = ranked.id;
