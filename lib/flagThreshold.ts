/** Parsed server-side; invalid or missing values default to 3. */
export function getFlagHideThreshold(): number {
  const n = Number.parseInt(process.env.FLAG_HIDE_THRESHOLD ?? "", 10);
  if (!Number.isFinite(n) || n < 1) return 3;
  return n;
}
