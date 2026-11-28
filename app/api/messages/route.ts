import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanupExpiredMessages, defaultExpiresAt } from "@/lib/messages";
import { getFlagHideThreshold } from "@/lib/flagThreshold";
import { rateLimit } from "@/lib/rateLimit";
import { postingCap } from "@/lib/postingCap";
import { findBlockedContent } from "@/lib/prefilter";
import { moderate } from "@/lib/moderation";
import { findMood } from "@/lib/moods";
import { decodeCursor, encodeCursor } from "@/lib/feedCursor";

const MAX_CONTENT_LENGTH = 2000;
const MIN_CONTENT_LENGTH = 1;
const PAGE_SIZE = 30;

function databaseNotConfiguredResponse() {
  return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
}

/** One page of the feed, newest first. `?before=<nextCursor>` returns older posts. */
export async function GET(request: Request) {
  const before = new URL(request.url).searchParams.get("before");
  const cursor = before === null ? null : decodeCursor(before);
  if (before !== null && !cursor) {
    return NextResponse.json({ error: "Invalid cursor." }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  const now = new Date();
  // Cleanup runs on the first page only, not on every "load older".
  if (!cursor) {
    try {
      await cleanupExpiredMessages();
    } catch (e) {
      console.warn("[GhostBoard] cleanupExpiredMessages failed:", e);
    }
  }

  try {
    const threshold = getFlagHideThreshold();
    const rows = await prisma.message.findMany({
      where: {
        expiresAt: { gt: now },
        pending: false,
        legalHold: false,
        flags: { lt: threshold },
        ...(cursor && {
          OR: [
            { createdAt: { lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { lt: cursor.id } },
          ],
        }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      // One extra row tells us whether an older page exists.
      take: PAGE_SIZE + 1,
      select: {
        id: true,
        content: true,
        mood: true,
        likes: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    const messages = rows.slice(0, PAGE_SIZE);
    const last = messages.at(-1);
    const nextCursor = rows.length > PAGE_SIZE && last ? encodeCursor(last) : null;

    return NextResponse.json({ messages, nextCursor });
  } catch (e) {
    console.error("[GhostBoard] GET /api/messages failed:", e);
    return NextResponse.json({ error: "Failed to load messages." }, { status: 500 });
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

  const rawMood = (body as { mood?: unknown }).mood ?? null;
  const mood = rawMood === null ? null : findMood(rawMood)?.id;
  if (mood === undefined) {
    return NextResponse.json({ error: "Unknown mood." }, { status: 400 });
  }

  const blocked = findBlockedContent(content);
  if (blocked) {
    return NextResponse.json({ error: blocked }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return databaseNotConfiguredResponse();
  }

  // Checked before moderation, so a flood cannot use up the moderation allowance.
  try {
    const full = await postingCap();
    if (full) return full;
  } catch (e) {
    console.error("[GhostBoard] posting cap check failed:", e);
    return NextResponse.json({ error: "Failed to create message." }, { status: 500 });
  }

  const verdict = await moderate(content);
  if (verdict === "reject") {
    return NextResponse.json(
      { error: "This one breaks the house rules, so it was not posted." },
      { status: 422 },
    );
  }
  if (verdict === "crisis") {
    return NextResponse.json(
      {
        crisis: true,
        error:
          "It sounds like you might be going through something heavy. You deserve real support: in the US, call or text 988 (Suicide & Crisis Lifeline), any time. This was not posted.",
      },
      { status: 422 },
    );
  }
  const pending = verdict === "hold";

  const createdAt = new Date();
  try {
    const message = await prisma.message.create({
      data: {
        content,
        mood,
        pending,
        expiresAt: defaultExpiresAt(createdAt),
      },
      select: {
        id: true,
        content: true,
        mood: true,
        likes: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    // A held post returns no id or content, so it cannot be liked or flagged yet.
    if (pending) return NextResponse.json({ pending: true }, { status: 202 });
    return NextResponse.json({ message }, { status: 201 });
  } catch (e) {
    console.error("[GhostBoard] POST /api/messages failed:", e);
    return NextResponse.json({ error: "Failed to create message." }, { status: 500 });
  }
}
