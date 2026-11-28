import { prisma } from "@/lib/prisma";

const MESSAGE_TTL_MS = 24 * 60 * 60 * 1000;

/** Deletes expired posts, except any under legal hold. */
export async function cleanupExpiredMessages(): Promise<void> {
  await prisma.message.deleteMany({
    where: { expiresAt: { lte: new Date() }, legalHold: false },
  });
}

export function defaultExpiresAt(from: Date = new Date()): Date {
  return new Date(from.getTime() + MESSAGE_TTL_MS);
}

export function isExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}
