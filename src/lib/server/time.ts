import "server-only";

/** The moment `n` days before now. */
export function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400_000);
}
