import { afterEach, describe, expect, it, vi } from "vitest";
import { requireAdmin } from "@/lib/adminAuth";
import { getFlagHideThreshold } from "@/lib/flagThreshold";
import { rateLimit } from "@/lib/rateLimit";

const from = (ip: string, token?: string) =>
  new Request("http://localhost/", {
    headers: { "x-real-ip": ip, ...(token ? { "x-admin-token": token } : {}) },
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("blocks over the limit, per IP, until the window ends", () => {
    vi.useFakeTimers();
    const hit = (ip: string) => rateLimit(from(ip), "test", 2, 60_000);
    expect(hit("a")).toBeNull();
    expect(hit("a")).toBeNull();
    const blocked = hit("a");
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toBe("60");
    expect(hit("b")).toBeNull();
    vi.advanceTimersByTime(60_000);
    expect(hit("a")).toBeNull();
  });
});

describe("requireAdmin", () => {
  it("is disabled when no token is configured", () => {
    vi.stubEnv("ADMIN_DELETE_TOKEN", "");
    expect(requireAdmin(from("c", "anything"), "off")?.status).toBe(403);
  });

  it("accepts only the exact token", () => {
    vi.stubEnv("ADMIN_DELETE_TOKEN", "unit-test-value");
    expect(requireAdmin(from("d"), "off")?.status).toBe(403);
    expect(requireAdmin(from("d", "wrong"), "off")?.status).toBe(403);
    expect(requireAdmin(from("d", "unit-test-value"), "off")).toBeNull();
  });

  it("stops guessing after 30 tries", () => {
    vi.stubEnv("ADMIN_DELETE_TOKEN", "unit-test-value");
    for (let i = 0; i < 30; i++) requireAdmin(from("e", "wrong"), "off");
    expect(requireAdmin(from("e", "unit-test-value"), "off")?.status).toBe(429);
  });
});

describe("getFlagHideThreshold", () => {
  it("falls back to 3 for missing or invalid values", () => {
    for (const value of ["", "0", "abc"]) {
      vi.stubEnv("FLAG_HIDE_THRESHOLD", value);
      expect(getFlagHideThreshold()).toBe(3);
    }
    vi.stubEnv("FLAG_HIDE_THRESHOLD", "5");
    expect(getFlagHideThreshold()).toBe(5);
  });
});
