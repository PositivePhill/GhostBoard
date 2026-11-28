import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cleanupExpiredMessages } from "@/lib/messages";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Scheduled by vercel.json so deletion does not depend on visitors.
 * Vercel sends `Authorization: Bearer <CRON_SECRET>`. Without a secret, it stays shut.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(supplied), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    await cleanupExpiredMessages();
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    console.error("[GhostBoard] scheduled cleanup failed:", e);
    return NextResponse.json({ error: "Cleanup failed." }, { status: 500 });
  }
}
