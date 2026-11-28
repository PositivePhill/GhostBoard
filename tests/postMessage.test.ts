import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/messages/route";
import { moderate } from "@/lib/moderation";

const create = vi.hoisted(() => vi.fn());
vi.mock("@/lib/postingCap", () => ({ postingCap: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/prisma", () => ({ prisma: { message: { create } } }));
vi.mock("@/lib/moderation", () => ({ moderate: vi.fn() }));

let ip = 0;
const post = (content: string) =>
  POST(
    new Request("http://localhost/api/messages", {
      method: "POST",
      headers: { "x-real-ip": `post-test-${ip++}` },
      body: JSON.stringify({ content }),
    }),
  );

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgresql://unit-test");
  create.mockResolvedValue({ id: "1", content: "hello", likes: 0 });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("POST /api/messages", () => {
  it("blocks contact details before any outside call or write", async () => {
    const res = await post("call 602-555-0143");
    expect(res.status).toBe(400);
    expect(moderate).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("publishes allowed posts", async () => {
    vi.mocked(moderate).mockResolvedValue("allow");
    const res = await post("hello");
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0].data.pending).toBe(false);
  });

  it("saves held posts as pending and returns nothing about them", async () => {
    vi.mocked(moderate).mockResolvedValue("hold");
    const res = await post("hello");
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ pending: true });
    expect(create.mock.calls[0][0].data.pending).toBe(true);
  });

  it("does not save rejected posts", async () => {
    vi.mocked(moderate).mockResolvedValue("reject");
    expect((await post("hello")).status).toBe(422);
    expect(create).not.toHaveBeenCalled();
  });

  it("answers self-harm posts with the 988 line and does not save them", async () => {
    vi.mocked(moderate).mockResolvedValue("crisis");
    const body = await (await post("hello")).json();
    expect(body.crisis).toBe(true);
    expect(body.error).toContain("988");
    expect(create).not.toHaveBeenCalled();
  });
});
