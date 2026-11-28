import { describe, expect, it } from "vitest";
import { fadeOpacity, formatTimeLeft } from "@/lib/countdown";

const now = Date.UTC(2026, 0, 1);
const inSeconds = (s: number) => new Date(now + s * 1000).toISOString();

describe("formatTimeLeft", () => {
  it("ticks down to the second", () => {
    expect(formatTimeLeft(inSeconds(23 * 3600 + 4 * 60 + 9), now)).toBe("23h 04m 09s left");
    expect(formatTimeLeft(inSeconds(125), now)).toBe("2m 05s left");
    expect(formatTimeLeft(inSeconds(9), now)).toBe("9s left");
    expect(formatTimeLeft(inSeconds(-5), now)).toBe("vanishing…");
  });
});

describe("fadeOpacity", () => {
  it("fades only in the last six hours", () => {
    expect(fadeOpacity(inSeconds(12 * 3600), now)).toBe(1);
    expect(fadeOpacity(inSeconds(3 * 3600), now)).toBeCloseTo(0.8);
    expect(fadeOpacity(inSeconds(0), now)).toBeCloseTo(0.6);
  });
});
