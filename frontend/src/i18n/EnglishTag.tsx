"use client";

import { useLocale } from "@/i18n/provider";

/**
 * Inline English gloss tag — shown only when the active locale is NOT English.
 * Renders as a small muted "(English text)" suffix next to a translated label,
 * helping users learn or verify the term while using a localized UI.
 *
 * Usage:
 *   <label>{t('workforce.columns.gender')}<EnglishTag text="Gender" /></label>
 *
 * When locale is 'en', this renders nothing.
 * When locale is 'km' or 'zh', this renders: <span class="...">(Gender)</span>
 */
export function EnglishTag({ text }: { text: string }) {
  const { showEnglishTag } = useLocale();
  if (!showEnglishTag) return null;
  return (
    <span className="ml-1 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
      ({text})
    </span>
  );
}