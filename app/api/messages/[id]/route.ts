import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminAuth";

type RouteContext = { params: Promise<{ id: string }> };

function allowPublicDeleteFromEnv(): boolean {
  return process.env.NEXT_PUBLIC_ALLOW_PUBLIC_DELETE === "true";
}

/**
 * Public delete is disabled by default; admin deletion can be done with x-admin-token.
 * Do not log ADMIN_DELETE_TOKEN or client-supplied token values.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
  }

  if (!allowPublicDeleteFromEnv()) {
    const denied = requireAdmin(request, "Deletion is disabled.");
    if (denied) return denied;
  }

  try {
    // A post under legal hold is never deleted, whoever asks.
    const { count } = await prisma.message.deleteMany({ where: { id, legalHold: false } });
    if (count === 0) {
      const held = await prisma.message.findUnique({ where: { id }, select: { id: true } });
      return held
        ? NextResponse.json({ error: "This post is under legal hold." }, { status: 409 })
        : NextResponse.json({ error: "Message not found" }, { status: 404 });
    }
  } catch (e) {
    console.error("[GhostBoard] DELETE /api/messages/[id] failed:", e);
    return NextResponse.json({ error: "Failed to delete message." }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
