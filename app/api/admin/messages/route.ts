import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminAuth";
import { getFlagHideThreshold } from "@/lib/flagThreshold";

const PAGE_SIZE = 200;

/** Unexpired posts, including hidden ones, most flagged first. */
export async function GET(request: Request) {
  const denied = requireAdmin(request, "Admin access is disabled.");
  if (denied) return denied;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
  }

  try {
    const messages = await prisma.message.findMany({
      where: { expiresAt: { gt: new Date() } },
      orderBy: [{ flags: "desc" }, { createdAt: "desc" }],
      take: PAGE_SIZE,
      select: {
        id: true,
        content: true,
        likes: true,
        flags: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return NextResponse.json(
      { messages, threshold: getFlagHideThreshold(), limit: PAGE_SIZE },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[GhostBoard] GET /api/admin/messages failed:", e);
    return NextResponse.json({ error: "Failed to load messages." }, { status: 500 });
  }
}
