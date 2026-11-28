import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as cleanup } from "@/app/api/cron/cleanup/route";
import { POST as flag } from "@/app/api/messages/[id]/flag/route";
import { POST as like } from "@/app/api/messages/[id]/like/route";
import { POSTS_PER_DAY, POSTS_PER_MINUTE, postingCap } from "@/lib/postingCap";

const db = vi.hoisted(() => ({
  count: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { message: db } }));

const context = { params: Promise.resolve({ id: "p1" }) };
let ip = 0;
const request = (headers: Record<string, string> = {}, body?: object) =>
  new Request("http://localhost/api", {
    method: body ? "POST" : "GET",
    headers: { "x-real-ip": `abuse-test-${ip++}`, ...headers },
    body: body && JSON.stringify(body),
  });

beforeEach(() => vi.stubEnv("DATABASE_URL", "postgresql://unit-test"));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("switched-off features", () => {
  it("refuses flags unless flags are turned on", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_FLAGS", "false");
    expect((await flag(request(), context)).status).toBe(404);
    expect(db.update).not.toHaveBeenCalled();
  });

  it("refuses likes when likes are turned off", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_LIKES", "false");
    expect((await like(request({}, { liked: true }), context)).status).toBe(404);
    expect(db.updateMany).not.toHaveBeenCalled();
  });
});

describe("board-wide posting cap", () => {
  // A fresh clock window per test keeps the in-memory attempt counter apart.
  let day = 1;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2030, 0, day++));
  });

  it("allows posting under both ceilings", async () => {
    db.count.mockResolvedValue(0);
    expect(await postingCap()).toBeNull();
  });

  it.each([
    ["minute", POSTS_PER_MINUTE, POSTS_PER_MINUTE],
    ["day", 0, POSTS_PER_DAY],
  ])("stops at the %s ceiling", async (_label, perMinute, perDay) => {
    db.count.mockResolvedValueOnce(perMinute).mockResolvedValueOnce(perDay);
    expect((await postingCap())?.status).toBe(429);
  });

  it("stops a burst of attempts even if none are saved", async () => {
    db.count.mockResolvedValue(0);
    for (let i = 0; i < 60; i++) expect(await postingCap()).toBeNull();
    expect((await postingCap())?.status).toBe(429);
  });
});

describe("scheduled cleanup", () => {
  it("stays shut with no secret configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await cleanup(request({ authorization: "Bearer " }))).status).toBe(401);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses the wrong secret and runs with the right one", async () => {
    vi.stubEnv("CRON_SECRET", "unit-test-value");
    expect((await cleanup(request({ authorization: "Bearer nope" }))).status).toBe(401);
    expect(db.deleteMany).not.toHaveBeenCalled();
    const ok = await cleanup(request({ authorization: "Bearer unit-test-value" }));
    expect(ok.status).toBe(204);
    expect(db.deleteMany.mock.calls[0][0].where.legalHold).toBe(false);
  });
});
