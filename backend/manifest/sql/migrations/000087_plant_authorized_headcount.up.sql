-- Add a plant-level authorized headcount target to the plants table: a top-down capacity /
-- licensed-headcount figure for the plant, set independently of the bottom-up sum of department
-- authorized_headcount values. Shown and editable on the Plant Settings page's "Operational
-- Parameters & Timezone" section as "Target Total Employee" (PATCH /plants/:id). 0 = not set.
-- Distinct from departments.authorized_headcount (bottom-up planning) and from the plants list's
-- derived `headcount` (actual current employees) — see todos/Plant_Settings_Target_Total_Employee.
ALTER TABLE plants ADD COLUMN authorized_headcount INTEGER NOT NULL DEFAULT 0
  CHECK (authorized_headcount >= 0);