import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminAuth";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * `{ "hold": true }` preserves a post: it leaves the public feed and cannot be
 * deleted. `{ "hold": false }` releases it, and normal expiry applies again.
 */
export async function POST(request: Request, context: RouteContext) {
  const denied = requireAdmin(request, "Admin access is disabled.");
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as { hold?: unknown } | null;
  if (typeof body?.hold !== "boolean") {
    return NextResponse.json({ error: "hold must be a boolean." }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
  }

  const { id } = await context.params;

  try {
    const result = await prisma.message.updateMany({
      where: { id },
      data: { legalHold: body.hold },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    console.error("[GhostBoard] POST /api/admin/messages/[id]/hold failed:", e);
    return NextResponse.json({ error: "Failed to change the hold." }, { status: 500 });
  }
}
