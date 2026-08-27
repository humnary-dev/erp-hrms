-- Add preferred_language column to users table for i18n language preference persistence.
-- Default is 'en' (English) — must stay in sync with frontend's LOCALES constant in
-- src/i18n/request.ts and the LanguageSwitcher options.
ALTER TABLE users ADD COLUMN preferred_language VARCHAR(10) NOT NULL DEFAULT 'en'
  CHECK (preferred_language IN ('en', 'km', 'zh'));