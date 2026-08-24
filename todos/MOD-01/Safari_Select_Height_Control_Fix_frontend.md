# Safari Select Height Control Fix

**Source:** User request, 2026-08-24. User reported: "selection's height control wrong when we use safari browser. it's shorter than 'Text Box' height."

**Status:** Shipped 2026-08-24.

---

## Ask

When using the Safari browser, native `<select>` dropdown controls are rendered shorter (less height) than `<input type="text">` controls, even when the same padding (e.g. `py-1.5`) and border styles are applied. This causes vertical misalignment of filter bars and forms containing both dropdown selects and text boxes.

## Root Cause

Under WebKit (Safari's browser engine), native `<select>` elements use browser-specific appearance styling (`-webkit-appearance: menulist` or `-webkit-appearance: menulist-button`) by default. This overrides custom vertical padding (`py-*`) and heights, resulting in a height mismatch with text inputs.

## Solution

Apply a global reset for `<select>` elements in the stylesheet:
1. Set `appearance: none` and `-webkit-appearance: none` to override browser-native dropdown UI widgets and make selects fully styleable using standard CSS box model rules (matching text inputs).
2. Since `appearance: none` removes the default browser dropdown arrow, add a custom SVG chevron icon as a background image (e.g. using slate-500 color stroke, which displays clearly in both light and dark themes).
3. Position the custom arrow with `background-position: right 0.5rem center`, `background-repeat: no-repeat`, and add right padding (`padding-right: 2rem` or similar) to prevent option text from overlapping the dropdown arrow.

## Verification

- [x] Select height matches input text box height in Safari when using the same padding.
- [x] Dropdown arrow displays correctly in both light and dark themes.
- [x] TypeScript compilation (`npx tsc --noEmit`) and ESLint pass with 0 errors.
