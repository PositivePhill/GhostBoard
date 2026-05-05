import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFlagHideThreshold } from "@/lib/flagThreshold";

type RouteContext = { params: Promise<{ id: string }> };

function databaseNotConfiguredResponse() {
  return NextResponse.json(
    { error: "Database is not configured." },
    { status: 500 },
  );
}

function isMissingRecord(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2025"
  );
}

export async function POST(_request: Request, context: RouteContext) {
  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  const { id } = await context.params;
  const threshold = getFlagHideThreshold();

  try {
    const updated = await prisma.message.update({
      where: { id },
      data: { flags: { increment: 1 } },
      select: { flags: true },
    });
    const hidden = updated.flags >= threshold;
    return NextResponse.json({ flags: updated.flags, hidden });
  } catch (e) {
    if (isMissingRecord(e)) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    console.error("[GhostBoard] POST /api/messages/[id]/flag failed:", e);
    return NextResponse.json({ error: "Failed to flag message." }, { status: 500 });
  }
}
