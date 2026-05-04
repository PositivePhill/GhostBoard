import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanupExpiredMessages, defaultExpiresAt } from "@/lib/messages";

const MAX_CONTENT_LENGTH = 2000;
const MIN_CONTENT_LENGTH = 1;

export async function GET() {
  const now = new Date();
  try {
    await cleanupExpiredMessages();
  } catch (e) {
    console.warn("[GhostBoard] cleanupExpiredMessages failed:", e);
  }
  const messages = await prisma.message.findMany({
    where: { expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      content: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return NextResponse.json({ messages });
}

export async function POST(request: Request) {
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

  const createdAt = new Date();
  const message = await prisma.message.create({
    data: {
      content,
      expiresAt: defaultExpiresAt(createdAt),
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
