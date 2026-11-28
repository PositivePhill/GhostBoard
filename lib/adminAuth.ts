import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Returns an error response unless x-admin-token matches ADMIN_DELETE_TOKEN.
 * Never log the configured or supplied token.
 */
export function requireAdmin(request: Request, disabledMessage: string): NextResponse | null {
  const adminToken = process.env.ADMIN_DELETE_TOKEN;
  if (!adminToken) {
    return NextResponse.json({ error: disabledMessage }, { status: 403 });
  }

  // Counted before the comparison, so guessing stops once the limit is reached.
  const limited = rateLimit(request, "admin", 30, 60_000);
  if (limited) return limited;

  const supplied = request.headers.get("x-admin-token");
  if (!supplied || !timingSafeEqual(digest(supplied), digest(adminToken))) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  return null;
}
