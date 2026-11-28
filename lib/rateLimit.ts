import { NextResponse } from "next/server";

/**
 * Best-effort, in-memory, fixed-window rate limiting.
 * Counts are per server instance and reset on cold start or redeploy.
 */
type Window = { count: number; resetAt: number };

const MAX_KEYS = 10_000;
const windows = new Map<string, Window>();

/** Vercel sets these headers itself. On other hosts, the proxy must overwrite them. */
function clientIp(request: Request): string {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/**
 * Returns a 429 response when the caller is over the limit, otherwise null.
 * Pass a null request to count everyone together.
 */
export function rateLimit(
  request: Request | null,
  scope: string,
  limit: number,
  windowMs: number,
): NextResponse | null {
  const now = Date.now();
  const key = `${scope}:${request ? clientIp(request) : "everyone"}`;
  let current = windows.get(key);

  if (!current || current.resetAt <= now) {
    if (windows.size >= MAX_KEYS) {
      for (const [k, w] of windows) {
        if (w.resetAt <= now) windows.delete(k);
      }
      // Still full: drop the oldest entry so memory stays bounded.
      if (windows.size >= MAX_KEYS) {
        const oldest = windows.keys().next().value;
        if (oldest !== undefined) windows.delete(oldest);
      }
    }
    current = { count: 0, resetAt: now + windowMs };
    windows.set(key, current);
  }

  current.count += 1;
  if (current.count <= limit) return null;

  return NextResponse.json(
    { error: "Too many requests. Try again later." },
    {
      status: 429,
      headers: { "Retry-After": String(Math.ceil((current.resetAt - now) / 1000)) },
    },
  );
}
