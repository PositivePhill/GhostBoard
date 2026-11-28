import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/messages/route";
import { findMood, MOODS } from "@/lib/moods";

const create = vi.hoisted(() => vi.fn());
vi.mock("@/lib/postingCap", () => ({ postingCap: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/prisma", () => ({ prisma: { message: { create } } }));
vi.mock("@/lib/moderation", () => ({ moderate: vi.fn().mockResolvedValue("allow") }));

let ip = 0;
const post = (body: object) =>
  POST(
    new Request("http://localhost/api/messages", {
      method: "POST",
      headers: { "x-real-ip": `mood-test-${ip++}` },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgresql://unit-test");
  create.mockResolvedValue({ id: "1" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  create.mockReset();
});

describe("moods", () => {
  it("only recognises the listed ids", () => {
    for (const mood of MOODS) expect(findMood(mood.id)).toBe(mood);
    expect(findMood("rage")).toBeUndefined();
    expect(findMood(null)).toBeUndefined();
  });

  it("saves a chosen mood", async () => {
    expect((await post({ content: "hello", mood: "calm" })).status).toBe(201);
    expect(create.mock.calls[0][0].data.mood).toBe("calm");
  });

  it.each([{}, { mood: null }])("treats %j as no mood", async (extra) => {
    expect((await post({ content: "hello", ...extra })).status).toBe(201);
    expect(create.mock.calls[0][0].data.mood).toBeNull();
  });

  it.each(["rage", "", 5, "<script>"])("rejects %j without saving", async (mood) => {
    expect((await post({ content: "hello", mood })).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });
});
