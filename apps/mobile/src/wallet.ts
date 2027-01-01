export function displayEsimStatus(
  status: string,
  expiresAt: string | null = null,
  now = Date.now(),
) {
  const expiry = expiresAt ? Date.parse(expiresAt) : NaN;
  return (status === "active" || status === "ready") &&
    Number.isFinite(expiry) &&
    expiry <= now
    ? "expired"
    : status;
}
export function isCurrentEsim(status: string, expiresAt: string | null = null) {
  status = displayEsimStatus(status, expiresAt);
  return (
    status !== "expired" && status !== "suspended" && status !== "cancelled"
  );
}
export function sortEsims<
  T extends { status: string; expires_at: string | null; id: string },
>(items: T[]): T[] {
  const rank = (status: string) =>
    status === "active"
      ? 0
      : status === "ready"
        ? 1
        : isCurrentEsim(status)
          ? 2
          : 3;
  return [...items].sort(
    (a, b) =>
      rank(displayEsimStatus(a.status, a.expires_at)) -
        rank(displayEsimStatus(b.status, b.expires_at)) ||
      (a.expires_at ?? "9999").localeCompare(b.expires_at ?? "9999") ||
      a.id.localeCompare(b.id),
  );
}
export function usageSnapshot(total: number | undefined, used: number | null) {
  if (
    !total ||
    !Number.isFinite(total) ||
    total <= 0 ||
    used === null ||
    !Number.isFinite(used) ||
    used < 0
  )
    return null;
  return {
    remaining: Math.max(0, total - used),
    fraction: Math.min(1, used / total),
  };
}
