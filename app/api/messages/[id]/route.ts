import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

/** Remove a message (moderation / report follow-up). */
export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 500 },
    );
  }

  try {
    await prisma.message.delete({ where: { id } });
  } catch {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
