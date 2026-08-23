ALTER TABLE tbl_grade
  ADD COLUMN IF NOT EXISTS display_order_no INTEGER NOT NULL DEFAULT 0;

-- Backfill existing grades ordered by their existing point ranking (low to high), falling back to
-- name for ties/nulls, since point is the closest thing to an existing manual order today.
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY point ASC NULLS LAST, name ASC) AS rn
  FROM tbl_grade
)
UPDATE tbl_grade
SET display_order_no = ranked.rn
FROM ranked
WHERE tbl_grade.id = ranked.id;
