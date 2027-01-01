"use client";
import { metaPreference, metaPreferenceKey } from "./meta-pixel";
import { browserStatsBlocked } from "./client";

let syncing: Promise<boolean> | null = null;
let syncedExpiry = 0;
export function syncMetaServerConsent() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(metaPreferenceKey);
  } catch {
    /* denied */
  }
  const allowed = !browserStatsBlocked() && metaPreference(raw) === "yes";
  const expires = allowed ? Number(JSON.parse(raw!).expires) : 0;
  if (allowed && expires === syncedExpiry) return Promise.resolve(true);
  // Serialize changes so withdrawing cannot race behind a prior grant.
  const previous = syncing;
  syncing = (async () => {
    await previous?.catch(() => false);
    try {
      const r = await fetch("/api/meta/consent", {
        method: "POST",
        keepalive: true,
        signal: AbortSignal.timeout(2000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ choice: allowed ? "yes" : "no", expires }),
      });
      const ok = r.ok && (await r.json()).accepted === true;
      syncedExpiry = ok && allowed ? expires : 0;
      return ok && allowed;
    } catch {
      syncedExpiry = 0;
      return false;
    }
  })();
  return syncing;
}
export function relayMetaEvent(event: {
  name: string;
  event_id: string;
  path: string;
  data: Record<string, unknown>;
}) {
  void (async () => {
    if (!(await syncMetaServerConsent())) return;
    // Recheck after waiting for consent synchronization, including withdrawals.
    try {
      if (
        browserStatsBlocked() ||
        metaPreference(localStorage.getItem(metaPreferenceKey)) !== "yes"
      )
        return;
      await fetch("/api/meta/event", {
        method: "POST",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(event),
      });
    } catch {
      /* Optional measurement cannot block buying. */
    }
  })();
}
