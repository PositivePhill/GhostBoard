import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanupExpiredMessages, defaultExpiresAt } from "@/lib/messages";
import { getFlagHideThreshold } from "@/lib/flagThreshold";
import { rateLimit } from "@/lib/rateLimit";

const MAX_CONTENT_LENGTH = 2000;
const MIN_CONTENT_LENGTH = 1;

function databaseNotConfiguredResponse() {
  return NextResponse.json(
    { error: "Database is not configured." },
    { status: 500 },
  );
}

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  const now = new Date();
  try {
    await cleanupExpiredMessages();
  } catch (e) {
    console.warn("[GhostBoard] cleanupExpiredMessages failed:", e);
  }

  try {
    const threshold = getFlagHideThreshold();
    const messages = await prisma.message.findMany({
      where: {
        expiresAt: { gt: now },
        flags: { lt: threshold },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        content: true,
        likes: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return NextResponse.json({ messages });
  } catch (e) {
    console.error("[GhostBoard] GET /api/messages failed:", e);
    return NextResponse.json(
      { error: "Failed to load messages." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "post", 5, 60_000);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("content" in body) ||
    typeof (body as { content: unknown }).content !== "string"
  ) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  const content = (body as { content: string }).content.trim();
  if (content.length < MIN_CONTENT_LENGTH) {
    return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return NextResponse.json(
      { error: `Message must be at most ${MAX_CONTENT_LENGTH} characters` },
      { status: 400 },
    );
  }

  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  const createdAt = new Date();
  try {
    const message = await prisma.message.create({
      data: {
        content,
        expiresAt: defaultExpiresAt(createdAt),
      },
      select: {
        id: true,
        content: true,
        likes: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (e) {
    console.error("[GhostBoard] POST /api/messages failed:", e);
    return NextResponse.json(
      { error: "Failed to create message." },
      { status: 500 },
    );
  }
}
