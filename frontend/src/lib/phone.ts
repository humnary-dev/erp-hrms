/**
 * Telephone / Mobile phone format validation & cleaning utilities.
 * Supports standard local and international phone numbers (digits, spaces, hyphens, dots, parentheses, optional leading +).
 */

const PHONE_REGEX = /^\+?[0-9\s\-().]{6,20}$/;

/**
 * Validates whether a phone number matches standard phone format.
 * - Digits, spaces, hyphens, dots, parentheses, optional leading '+'
 * - Total digit count between 6 and 16
 * @param phone The phone number string to validate.
 * @param required Whether empty/whitespace string is considered invalid.
 */
export function isValidPhone(phone?: string | null, required = false): boolean {
  if (!phone || !phone.trim()) {
    return !required;
  }
  const trimmed = phone.trim();
  if (!PHONE_REGEX.test(trimmed)) {
    return false;
  }
  const digitCount = (trimmed.match(/\d/g) || []).length;
  return digitCount >= 6 && digitCount <= 16;
}

/**
 * Sanitizes input text to only allow valid phone characters (digits, +, -, space, (, ), .),
 * ensuring '+' is only permitted at the very beginning.
 */
export function cleanPhoneInput(value: string): string {
  if (!value) return "";
  // Keep only allowed characters
  let cleaned = value.replace(/[^0-9+\s\-().]/g, "");

  // Ensure '+' only appears at index 0
  if (cleaned.includes("+")) {
    const isLeading = cleaned.startsWith("+");
    cleaned = cleaned.replace(/\+/g, "");
    if (isLeading) {
      cleaned = "+" + cleaned;
    }
  }

  // Limit max length to 20 characters
  return cleaned.slice(0, 20);
}
