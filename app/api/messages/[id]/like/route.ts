import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

type RouteContext = { params: Promise<{ id: string }> };

function databaseNotConfiguredResponse() {
  return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
}

export async function POST(request: Request, context: RouteContext) {
  const limited = rateLimit(request, "like", 30, 60_000);
  if (limited) return limited;

  if (process.env.NEXT_PUBLIC_ENABLE_LIKES === "false") {
    return NextResponse.json({ error: "Likes are turned off." }, { status: 404 });
  }

  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    typeof (body as { liked?: unknown }).liked !== "boolean"
  ) {
    return NextResponse.json({ error: "liked must be a boolean." }, { status: 400 });
  }

  const liked = (body as { liked: boolean }).liked;

  try {
    if (liked) {
      const row = await prisma.message.updateMany({
        where: { id, legalHold: false },
        data: { likes: { increment: 1 } },
      });
      if (row.count === 0) {
        return NextResponse.json({ error: "Message not found." }, { status: 404 });
      }
    } else {
      const result = await prisma.$executeRaw`
        UPDATE "messages"
        SET "likes" = GREATEST("likes" - 1, 0)
        WHERE "id" = ${id} AND "legal_hold" = false;
      `;
      const n = typeof result === "bigint" ? Number(result) : result;
      if (n === 0) {
        return NextResponse.json({ error: "Message not found." }, { status: 404 });
      }
    }

    const msg = await prisma.message.findUnique({
      where: { id },
      select: { likes: true },
    });
    if (!msg) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    return NextResponse.json({ likes: msg.likes });
  } catch (e) {
    console.error("[GhostBoard] POST /api/messages/[id]/like failed:", e);
    return NextResponse.json({ error: "Failed to update like." }, { status: 500 });
  }
}
