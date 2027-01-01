import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  metaPixelId,
  metaPreference,
  metaPublicPage,
  validMetaConversion,
} from "../src/lib/analytics/meta-pixel.ts";
import {
  metaPurchase,
  metaPurchaseStart,
} from "../src/lib/analytics/meta-purchase.ts";
test("Meta requires its own explicit, bounded and unexpired choice", () => {
  assert.equal(metaPixelId, "1787726812346482");
  const now = Date.now();
  for (const raw of [
    null,
    "yes",
    "true",
    "{}",
    '{"choice":"yes"}',
    JSON.stringify({ choice: "yes", expires: now - 1 }),
    JSON.stringify({ choice: "yes", expires: now + 181 * 86400000 }),
  ])
    assert.equal(metaPreference(raw, now), null);
  assert.equal(
    metaPreference(
      JSON.stringify({ choice: "yes", expires: now + 86400000 }),
      now,
    ),
    "yes",
  );
  assert.equal(
    metaPreference(
      JSON.stringify({ choice: "no", expires: now + 86400000 }),
      now,
    ),
    "no",
  );
});
test("pixel scope excludes receipts, accounts, checkout inputs, QR, support and administration", () => {
  for (const path of [
    "/es",
    "/en/esim/japan",
    "/es/esim/europe-33-areas",
    "/en/destinations",
    "/es/plan/japan/JP_10_30_nonhkip",
  ])
    assert.ok(metaPublicPage(path), path);
  for (const path of [
    "/es/admin",
    "/es/account",
    "/es/compra",
    "/en/checkout",
    "/es/checkout/result",
    "/es/esim/access",
    "/es/instalar",
    "/es/support",
    "/portal",
    "/meta-pixel/events",
    "/api/checkout/status",
  ])
    assert.equal(metaPublicPage(path), false, path);
});
test("bridge accepts only minimal conversion data and rejects PII, URLs and forged fields", () => {
  const event = {
    name: "Purchase",
    event_id: "a".repeat(64),
    value: 15,
    currency: "USD",
  };
  assert.ok(validMetaConversion(event));
  assert.ok(
    validMetaConversion({
      ...event,
      name: "InitiateCheckout",
      event_id: randomUUID(),
      num_items: 1,
      content_ids: ["EU-33_10_30"],
    }),
  );
  for (const patch of [
    { email: "buyer@example.invalid" },
    { order_id: randomUUID() },
    { event_source_url: "https://site/?order=secret" },
    { value: Infinity },
    { value: -1 },
    { value: 0 },
    { currency: "usd" },
    { name: "PageView" },
    { event_id: randomUUID() },
    { content_ids: ["<script>"] },
    { num_items: 1.5 },
  ])
    assert.equal(validMetaConversion({ ...event, ...patch }), false);
});
test("Purchase uses confirmed live orders, actual payment currency and a stable platform-specific HMAC", () => {
  const key = "meta-key-".repeat(8),
    order = {
      id: randomUUID(),
      status: "paid",
      livemode: true,
      created_at: new Date(Date.parse(metaPurchaseStart) + 1000).toISOString(),
      amount_total: 2000,
      currency: "usd",
      payment_total: 1500,
      payment_currency: "USD",
    };
  const event = metaPurchase(order, key);
  assert.equal(event.value, 15);
  assert.equal(event.currency, "USD");
  assert.match(event.event_id, /^[a-f0-9]{64}$/);
  assert.equal(event.event_id, metaPurchase(order, key).event_id);
  assert.ok(!JSON.stringify(event).includes(order.id));
  assert.notEqual(event.event_id, metaPurchase(order, key + "x").event_id);
  assert.equal(
    metaPurchase(
      { ...order, payment_total: 2300, payment_currency: "JPY" },
      key,
    ).value,
    2300,
  );
  for (const patch of [
    { status: "pending" },
    { status: "failed" },
    { livemode: false },
    { created_at: "invalid" },
    { created_at: "2026-11-01T00:00:00Z" },
    { payment_total: 0 },
    { payment_total: NaN },
    { payment_currency: "XXX" },
    { id: "invalid" },
  ])
    assert.equal(metaPurchase({ ...order, ...patch }, key), null);
  assert.equal(metaPurchase(order, undefined), null);
});
