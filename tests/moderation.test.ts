import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { judge, moderate } from "@/lib/moderation";

const reply = (scores: Record<string, number>, flagged = false) =>
  Response.json({ results: [{ flagged, category_scores: scores }] });

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "unit-test-value");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("judge", () => {
  it("allows low scores", () => expect(judge(false, { violence: 0.1 })).toBe("allow"));
  it("rejects clear violations", () => {
    expect(judge(true, { "harassment/threatening": 0.9 })).toBe("reject");
    expect(judge(true, { "sexual/minors": 0.6 })).toBe("reject");
  });
  it("holds borderline scores and anything flagged", () => {
    expect(judge(false, { harassment: 0.6 })).toBe("hold");
    expect(judge(true, { violence: 0.3 })).toBe("hold");
    expect(judge(false, { "sexual/minors": 0.25 })).toBe("hold");
  });
  it("routes self-harm to crisis support", () => {
    expect(judge(true, { "self-harm/intent": 0.7 })).toBe("crisis");
  });
});

describe("moderate", () => {
  it("uses the service verdict", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ violence: 0.01 })));
    await expect(moderate("hello")).resolves.toBe("allow");
  });

  it("holds without calling out when there is no key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(moderate("hello")).resolves.toBe("hold");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["an error status", () => Promise.resolve(new Response("no", { status: 429 }))],
    ["a network failure", () => Promise.reject(new Error("offline"))],
    ["a timeout", () => Promise.reject(new DOMException("slow", "TimeoutError"))],
    ["an unexpected body", () => Promise.resolve(Response.json({}))],
  ])("holds on %s", async (_label, behaviour) => {
    vi.stubGlobal("fetch", vi.fn(behaviour));
    await expect(moderate("hello")).resolves.toBe("hold");
  });
});
