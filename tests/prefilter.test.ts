import { describe, expect, it } from "vitest";
import { findBlockedContent } from "@/lib/prefilter";

describe("findBlockedContent", () => {
  it.each([
    ["phone numbers", "call me 602-555-0143"],
    ["phone numbers", "(602) 555 0143 tonight"],
    ["phone numbers", "+1 602.555.0143"],
    ["phone numbers", "6025550143"],
    ["email addresses", "write to someone@example.com"],
    ["street addresses", "he lives at 123 Main Street"],
    ["street addresses", "42 N Oak Park Dr is the house"],
    ["street addresses", "go to 900 elm avenue"],
    ["links", "see https://example.com/x"],
    ["links", "visit www.example.org"],
    ["links", "my site is example.io"],
    ["phone numbers", "602​-555-0143"],
  ])("blocks %s: %s", (kind, text) => {
    expect(findBlockedContent(text)).toContain(kind);
  });

  it.each([
    "I have 3 cats and 2 dogs",
    "it took 5 hours to drive home",
    "2026 was a long year. Me too.",
    "I walked 10000 steps today",
    "the best way to spend 100 dollars",
  ])("allows ordinary text: %s", (text) => {
    expect(findBlockedContent(text)).toBeNull();
  });
});
