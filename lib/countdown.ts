const HOUR_MS = 60 * 60 * 1000;
const FADE_WINDOW_MS = 6 * HOUR_MS;
const MIN_OPACITY = 0.6;

function msLeft(expiresAt: string, now: number): number {
  return Math.max(0, new Date(expiresAt).getTime() - now);
}

/** Ticking label such as "23h 04m 09s left". */
export function formatTimeLeft(expiresAt: string, now: number): string {
  const total = Math.floor(msLeft(expiresAt, now) / 1000);
  if (total === 0) return "vanishing…";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${s}s left`;
  if (m > 0) return `${m}m ${s}s left`;
  return `${total}s left`;
}

/** Full strength until the last six hours, then fades but stays readable. */
export function fadeOpacity(expiresAt: string, now: number): number {
  const remaining = Math.min(1, msLeft(expiresAt, now) / FADE_WINDOW_MS);
  return MIN_OPACITY + (1 - MIN_OPACITY) * remaining;
}

/** Share of the post's lifetime still left, from 1 down to 0. */
export function remainingFraction(createdAt: string, expiresAt: string, now: number): number {
  const lifetime = new Date(expiresAt).getTime() - new Date(createdAt).getTime();
  if (lifetime <= 0) return 0;
  return Math.min(1, msLeft(expiresAt, now) / lifetime);
}

/** "just now", "5m ago", or "3h ago". */
export function formatAge(createdAt: string, now: number): string {
  const minutes = Math.floor((now - new Date(createdAt).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}
