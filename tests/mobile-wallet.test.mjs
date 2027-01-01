import test from "node:test";
import assert from "node:assert/strict";
import {
  sortEsims,
  isCurrentEsim,
  usageSnapshot,
  displayEsimStatus,
} from "../apps/mobile/src/wallet.ts";
test("past validity belongs in history even if the last provider status was active", () => {
  const now = Date.parse("2026-11-08T00:00:00Z");
  assert.equal(
    displayEsimStatus("active", "2026-11-01T00:00:00Z", now),
    "expired",
  );
  assert.equal(
    displayEsimStatus("ready", "2026-12-01T00:00:00Z", now),
    "ready",
  );
  assert.equal(displayEsimStatus("active", "invalid", now), "active");
  assert.equal(
    displayEsimStatus("suspended", "2026-11-01T00:00:00Z", now),
    "suspended",
  );
});
test("wallet prioritizes active and ready without mutating input", () => {
  const items = ["expired", "ready", "active", "suspended"].map(
    (status, i) => ({ id: String(i), status, expires_at: null }),
  );
  assert.deepEqual(
    sortEsims(items).map((x) => x.status),
    ["active", "ready", "expired", "suspended"],
  );
  assert.equal(items[0].status, "expired");
  assert.equal(isCurrentEsim("expired"), false);
  assert.equal(isCurrentEsim("provisioning"), true);
});
test("usage remains unknown when unavailable and clamps recorded overuse", () => {
  assert.equal(usageSnapshot(10, null), null);
  assert.equal(usageSnapshot(0, 0), null);
  assert.equal(usageSnapshot(10, -1), null);
  assert.deepEqual(usageSnapshot(10, 4), { remaining: 6, fraction: 0.4 });
  assert.deepEqual(usageSnapshot(10, 12), { remaining: 0, fraction: 1 });
});
