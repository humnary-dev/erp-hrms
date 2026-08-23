ALTER TABLE departments
  ADD COLUMN IF NOT EXISTS display_order_no INTEGER NOT NULL DEFAULT 0;

-- Backfill existing departments ordered by plant and code
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY tenant_id, plant_id ORDER BY code ASC) AS rn
  FROM departments
)
UPDATE departments
SET display_order_no = ranked.rn
FROM ranked
WHERE departments.id = ranked.id;
