import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as setHold } from "@/app/api/admin/messages/[id]/hold/route";
import { DELETE } from "@/app/api/messages/[id]/route";
import { POST as flag } from "@/app/api/messages/[id]/flag/route";
import { POST as like } from "@/app/api/messages/[id]/like/route";
import { GET as feed } from "@/app/api/messages/route";
import { cleanupExpiredMessages } from "@/lib/messages";

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { message: db } }));

const context = { params: Promise.resolve({ id: "p1" }) };
let ip = 0;
const request = (method: string, body?: unknown, token = "unit-test-value") =>
  new Request("http://localhost/api", {
    method,
    headers: { "x-real-ip": `hold-test-${ip++}`, "x-admin-token": token },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgresql://unit-test");
  vi.stubEnv("ADMIN_DELETE_TOKEN", "unit-test-value");
  vi.stubEnv("NEXT_PUBLIC_ENABLE_FLAGS", "true");
  db.deleteMany.mockResolvedValue({ count: 1 });
  db.updateMany.mockResolvedValue({ count: 1 });
  db.update.mockResolvedValue({ flags: 1 });
  db.findUnique.mockResolvedValue({ likes: 1 });
  db.findMany.mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("legal hold", () => {
  it("is never removed by cleanup", async () => {
    await cleanupExpiredMessages();
    expect(db.deleteMany.mock.calls[0][0].where.legalHold).toBe(false);
  });

  it("is not shown in the public feed", async () => {
    await feed(new Request("http://localhost/api/messages"));
    expect(db.findMany.mock.calls[0][0].where.legalHold).toBe(false);
  });

  it("cannot be liked or flagged", async () => {
    await like(request("POST", { liked: true }), context);
    await flag(request("POST"), context);
    expect(db.updateMany.mock.calls[0][0].where).toEqual({ id: "p1", legalHold: false });
    expect(db.update.mock.calls[0][0].where).toEqual({ id: "p1", legalHold: false });
  });

  it("cannot be deleted, even by the admin", async () => {
    db.deleteMany.mockResolvedValue({ count: 0 });
    db.findUnique.mockResolvedValue({ id: "p1" });
    const res = await DELETE(request("DELETE"), context);
    expect(res.status).toBe(409);
    expect(db.deleteMany.mock.calls[0][0].where).toEqual({ id: "p1", legalHold: false });
  });

  it("still reports a missing post as missing", async () => {
    db.deleteMany.mockResolvedValue({ count: 0 });
    db.findUnique.mockResolvedValue(null);
    expect((await DELETE(request("DELETE"), context)).status).toBe(404);
  });

  it("can be set and released only with the admin token", async () => {
    expect((await setHold(request("POST", { hold: true }, "wrong"), context)).status).toBe(403);
    expect(db.updateMany).not.toHaveBeenCalled();
    expect((await setHold(request("POST", { hold: true }), context)).status).toBe(204);
    expect(db.updateMany.mock.calls[0][0].data).toEqual({ legalHold: true });
    expect((await setHold(request("POST", { hold: false }), context)).status).toBe(204);
    expect(db.updateMany.mock.calls[1][0].data).toEqual({ legalHold: false });
  });

  it("rejects a request that does not say which way", async () => {
    expect((await setHold(request("POST", {}), context)).status).toBe(400);
  });
});
