import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/messages/route";
import { appendUnique, fetchPages } from "@/lib/feedClient";
import { decodeCursor, encodeCursor } from "@/lib/feedCursor";

const db = vi.hoisted(() => ({ findMany: vi.fn(), deleteMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { message: db } }));

const row = (n: number) => ({ id: `id${n}`, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, n)) });
const get = (query = "") => GET(new Request(`http://localhost/api/messages${query}`));

beforeEach(() => vi.stubEnv("DATABASE_URL", "postgresql://unit-test"));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("feed cursor", () => {
  it("round-trips", () => {
    expect(decodeCursor(encodeCursor(row(5)))).toEqual(row(5));
  });

  it.each(["", "abc", "2026-01-01_id", "2026-13-45T99:99:99.000Z_id", "x_y_z"])(
    "rejects %j",
    (value) => expect(decodeCursor(value)).toBeNull(),
  );
});

describe("GET /api/messages", () => {
  it("returns 30 posts and a cursor when more exist", async () => {
    db.findMany.mockResolvedValue(Array.from({ length: 31 }, (_, i) => row(50 - i)));
    const body = await (await get()).json();
    expect(body.messages).toHaveLength(30);
    expect(body.nextCursor).toBe(encodeCursor(row(21)));
    expect(db.findMany.mock.calls[0][0].take).toBe(31);
    expect(db.deleteMany).toHaveBeenCalled();
  });

  it("returns no cursor on the last page", async () => {
    db.findMany.mockResolvedValue([row(1)]);
    expect((await (await get()).json()).nextCursor).toBeNull();
  });

  it("asks only for older posts and keeps the visibility filters", async () => {
    db.findMany.mockResolvedValue([]);
    await get(`?before=${encodeURIComponent(encodeCursor(row(9)))}`);
    const { where } = db.findMany.mock.calls[0][0];
    expect(where.OR).toEqual([
      { createdAt: { lt: row(9).createdAt } },
      { createdAt: row(9).createdAt, id: { lt: "id9" } },
    ]);
    expect(where.pending).toBe(false);
    expect(where.flags).toEqual({ lt: 3 });
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects a bad cursor without querying", async () => {
    expect((await get("?before=nonsense")).status).toBe(400);
    expect(db.findMany).not.toHaveBeenCalled();
  });
});

describe("client paging", () => {
  it("does not duplicate posts", () => {
    expect(appendUnique([{ id: "a" }], [{ id: "a" }, { id: "b" }])).toEqual([
      { id: "a" },
      { id: "b" },
    ]);
  });

  it("re-reads the loaded pages and stops at the end", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ messages: [{ id: "a" }], nextCursor: "c1" }))
      .mockResolvedValueOnce(Response.json({ messages: [{ id: "b" }], nextCursor: null }));
    vi.stubGlobal("fetch", fetchMock);
    const page = await fetchPages(5);
    expect(page).toEqual({ messages: [{ id: "a" }, { id: "b" }], nextCursor: null });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/messages",
      "/api/messages?before=c1",
    ]);
  });
});
