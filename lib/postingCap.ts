import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

/** Board-wide ceilings, whoever is posting. */
export const POSTS_PER_MINUTE = 30;
export const POSTS_PER_DAY = 3000;
const ATTEMPTS_PER_MINUTE = 60;

/**
 * Returns a 429 response when the whole board is too busy, otherwise null.
 * Saved posts are counted in the database, so all server instances agree.
 * Attempts that never get saved (rejected text) are counted in memory.
 */
export async function postingCap(): Promise<NextResponse | null> {
  const busy = rateLimit(null, "board", ATTEMPTS_PER_MINUTE, 60_000);
  if (busy) return busy;

  const since = (ms: number) => ({ createdAt: { gt: new Date(Date.now() - ms) } });
  const [minute, day] = await Promise.all([
    prisma.message.count({ where: since(60_000) }),
    prisma.message.count({ where: since(24 * 60 * 60_000) }),
  ]);
  if (minute < POSTS_PER_MINUTE && day < POSTS_PER_DAY) return null;

  return NextResponse.json(
    { error: "The board is very busy right now. Try again in a little while." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}
