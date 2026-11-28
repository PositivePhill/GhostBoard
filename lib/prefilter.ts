/** Local, best-effort checks for contact details and links. Nothing leaves the server. */

const EMAIL = /[a-z0-9._%+-]+\s*@\s*[a-z0-9-]+(\.[a-z0-9-]+)+/i;

const LINK =
  /(https?:\/\/|\bwww\.)\S+|\b[a-z0-9-]+\.(com|net|org|io|co|gg|me|ly|app|xyz|info|biz|us|dev|ai|tv|ru|link)\b/i;

// US numbers: 555-123-4567, (555) 123 4567, +1 555.123.4567, 5551234567
const PHONE = /(?<!\d)(\+?1[\s.-]?)?(\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/;

// "123 Main Street", "42 N Oak Park Dr". Name words must be capitalized.
const STREET_CAPITALIZED =
  /\b\d{1,6}\s+([NSEW]\.?\s+)?(([A-Z][A-Za-z.]*|\d+(st|nd|rd|th))\s+){1,3}(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Circle|Terrace|Highway|Hwy)\b/;

// "123 main street": lowercase, limited to unambiguous endings.
const STREET_LOWERCASE = /\b\d{2,6}\s+[a-z]+\s+(street|avenue|boulevard|ave|blvd)\b/i;

const checks: [RegExp, string][] = [
  [EMAIL, "email addresses"],
  [LINK, "links"],
  [PHONE, "phone numbers"],
  [STREET_CAPITALIZED, "street addresses"],
  [STREET_LOWERCASE, "street addresses"],
];

/** Returns a friendly rejection message, or null when nothing was found. */
export function findBlockedContent(content: string): string | null {
  // Fold look-alike characters and drop zero-width ones before matching.
  const text = content.normalize("NFKC").replace(/[​-‍⁠﻿]/g, "");
  const found = checks.find(([pattern]) => pattern.test(text));
  if (!found) return null;
  return `Keep it anonymous: ${found[1]} are not allowed. Remove it and try again.`;
}
