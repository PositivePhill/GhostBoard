import { describe, expect, it } from "vitest";
import { fadeOpacity, formatAge, formatTimeLeft, remainingFraction } from "@/lib/countdown";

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

describe("countdown bar and age", () => {
  it("empties as the post runs out", () => {
    expect(remainingFraction(inSeconds(0), inSeconds(100), now)).toBe(1);
    expect(remainingFraction(inSeconds(-75), inSeconds(25), now)).toBe(0.25);
    expect(remainingFraction(inSeconds(-200), inSeconds(-100), now)).toBe(0);
  });

  it("describes the age in plain words", () => {
    expect(formatAge(inSeconds(-30), now)).toBe("just now");
    expect(formatAge(inSeconds(-125), now)).toBe("2m ago");
    expect(formatAge(inSeconds(-3700), now)).toBe("1h ago");
  });
});
