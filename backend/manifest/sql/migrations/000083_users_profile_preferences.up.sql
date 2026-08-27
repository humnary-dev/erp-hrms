-- Add user-account-level profile preference columns to the users table for the Preferences Page:
--   avatar_url   — S3 object key for the user's account avatar (NULL = no avatar). Mirrors
--                  employees.photo_url: the column stores a storage object key, not a renderable
--                  URL; reads return a short-lived presigned download URL (see /users/me/avatar).
--                  Separate from the linked employee's photo so accounts with no linked employee
--                  (e.g. a pure SYSTEM_ADMIN login) can still have an avatar.
--   rows_per_page — single global rows-per-page preference (seeds every table). Replaces the
--                   per-table user-setting's page_size as the source of truth for paging, which the
--                   WorkforceTable footer select now persists here instead of dropping silently.
ALTER TABLE users ADD COLUMN avatar_url TEXT;
ALTER TABLE users ADD COLUMN rows_per_page INTEGER NOT NULL DEFAULT 50
  CHECK (rows_per_page BETWEEN 1 AND 500);