/**
 * Keyset cursor for the feed: the creation time and id of the last post sent.
 * It stays valid even if that post has since expired or been deleted.
 */
export type FeedCursor = { createdAt: Date; id: string };

export function encodeCursor({ createdAt, id }: FeedCursor): string {
  return `${createdAt.toISOString()}_${id}`;
}

/** Returns null for anything that is not a cursor we could have issued. */
export function decodeCursor(value: string): FeedCursor | null {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)_([A-Za-z0-9-]{1,64})$/.exec(value);
  if (!match) return null;
  const createdAt = new Date(match[1]);
  return Number.isNaN(createdAt.getTime()) ? null : { createdAt, id: match[2] };
}
