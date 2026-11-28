import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminAuth";
import { getFlagHideThreshold } from "@/lib/flagThreshold";

const PAGE_SIZE = 200;

/** Posts under legal hold, then unexpired posts: pending first, then most flagged. */
export async function GET(request: Request) {
  const denied = requireAdmin(request, "Admin access is disabled.");
  if (denied) return denied;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
  }

  try {
    const now = new Date();
    const pendingCount = await prisma.message.count({
      where: { pending: true, legalHold: false, expiresAt: { gt: now } },
    });
    const messages = await prisma.message.findMany({
      // Held posts stay listed after they expire.
      where: { OR: [{ expiresAt: { gt: now } }, { legalHold: true }] },
      orderBy: [
        { legalHold: "desc" },
        { pending: "desc" },
        { flags: "desc" },
        { createdAt: "desc" },
      ],
      take: PAGE_SIZE,
      select: {
        id: true,
        content: true,
        likes: true,
        flags: true,
        pending: true,
        legalHold: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return NextResponse.json(
      { messages, pendingCount, threshold: getFlagHideThreshold(), limit: PAGE_SIZE },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[GhostBoard] GET /api/admin/messages failed:", e);
    return NextResponse.json({ error: "Failed to load messages." }, { status: 500 });
  }
}
