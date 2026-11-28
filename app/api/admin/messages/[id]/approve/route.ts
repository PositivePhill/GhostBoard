import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminAuth";

type RouteContext = { params: Promise<{ id: string }> };

/** Publishes a held post. Its original expiry time is unchanged. */
export async function POST(request: Request, context: RouteContext) {
  const denied = requireAdmin(request, "Admin access is disabled.");
  if (denied) return denied;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
  }

  const { id } = await context.params;

  try {
    const result = await prisma.message.updateMany({
      where: { id },
      data: { pending: false },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    console.error("[GhostBoard] POST /api/admin/messages/[id]/approve failed:", e);
    return NextResponse.json({ error: "Failed to approve message." }, { status: 500 });
  }
}
