import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

function allowPublicDeleteFromEnv(): boolean {
  return process.env.NEXT_PUBLIC_ALLOW_PUBLIC_DELETE === "true";
}

/**
 * Public delete is disabled by default; admin deletion can be done with x-admin-token.
 * Do not log ADMIN_DELETE_TOKEN or client-supplied token values.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 500 },
    );
  }

  if (!allowPublicDeleteFromEnv()) {
    const adminToken = process.env.ADMIN_DELETE_TOKEN;
    if (!adminToken) {
      return NextResponse.json({ error: "Deletion is disabled." }, { status: 403 });
    }
    const headerToken = request.headers.get("x-admin-token");
    if (!headerToken || headerToken !== adminToken) {
      return NextResponse.json({ error: "Not authorized." }, { status: 403 });
    }
  }

  try {
    await prisma.message.delete({ where: { id } });
  } catch {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
