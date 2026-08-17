ALTER TABLE production_lines
  ADD COLUMN IF NOT EXISTS display_order_no INTEGER NOT NULL DEFAULT 0;

-- Backfill existing production lines ordered by department_id and code
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY tenant_id, department_id ORDER BY code ASC) AS rn
  FROM production_lines
)
UPDATE production_lines
SET display_order_no = ranked.rn
FROM ranked
WHERE production_lines.id = ranked.id;
