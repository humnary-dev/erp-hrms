// Supported locales — must stay in sync with:
//   - useWorkforceStore's locale type
//   - i18n/messages/*.json files
//   - LanguageSwitcher options
//   - backend's preferred_language validation
export const LOCALES = ["en", "km", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
