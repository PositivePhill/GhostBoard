import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFlagHideThreshold } from "@/lib/flagThreshold";
import { rateLimit } from "@/lib/rateLimit";

type RouteContext = { params: Promise<{ id: string }> };

function databaseNotConfiguredResponse() {
  return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
}

function isMissingRecord(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2025"
  );
}

export async function POST(request: Request, context: RouteContext) {
  const limited = rateLimit(request, "flag", 5, 10 * 60_000);
  if (limited) return limited;

  // Hiding the button is not enough: the address must refuse too.
  if (process.env.NEXT_PUBLIC_ENABLE_FLAGS !== "true") {
    return NextResponse.json({ error: "Flagging is turned off." }, { status: 404 });
  }

  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  const { id } = await context.params;
  // One flag per post per IP, so one visitor cannot reach the hide threshold alone.
  const repeat = rateLimit(request, `flag:${id}`, 1, 24 * 60 * 60_000);
  if (repeat) return repeat;

  const threshold = getFlagHideThreshold();

  try {
    const updated = await prisma.message.update({
      where: { id, legalHold: false },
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
