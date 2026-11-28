/** Browser-side paging helpers for the feed. */

export type FeedPage<T> = { messages: T[]; nextCursor: string | null };

export async function fetchPage<T>(cursor: string | null): Promise<FeedPage<T>> {
  const query = cursor ? `?before=${encodeURIComponent(cursor)}` : "";
  const res = await fetch(`/api/messages${query}`);
  if (!res.ok) throw new Error("Failed to load messages");
  return (await res.json()) as FeedPage<T>;
}

/** Adds older posts, skipping any already on screen. */
export function appendUnique<T extends { id: string }>(current: T[], older: T[]): T[] {
  const seen = new Set(current.map((m) => m.id));
  return [...current, ...older.filter((m) => !seen.has(m.id))];
}

/**
 * Re-reads as many pages as are on screen, so a refresh keeps the reader's place
 * and still drops posts that were removed or hidden.
 */
export async function fetchPages<T extends { id: string }>(count: number): Promise<FeedPage<T>> {
  let messages: T[] = [];
  let nextCursor: string | null = null;
  for (let page = 0; page < count; page++) {
    const data: FeedPage<T> = await fetchPage<T>(nextCursor);
    messages = appendUnique(messages, data.messages);
    nextCursor = data.nextCursor;
    if (!nextCursor) break;
  }
  return { messages, nextCursor };
}
