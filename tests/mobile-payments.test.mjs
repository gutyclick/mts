import test from "node:test";
import assert from "node:assert/strict";
import { legalVersion } from "../src/lib/legal-version.ts";
import {
  mobileCheckoutRequest,
  verifyMobilePayment,
  mobilePaymentMode,
} from "../src/lib/mobile/payment-core.ts";

test("mobile checkout defaults to test and cannot infer live from web configuration", () => {
  assert.equal(mobilePaymentMode({ CHECKOUT_PAYMENT_MODE: "live" }), "test");
  assert.throws(() => mobilePaymentMode({ MOBILE_CHECKOUT_MODE: "invalid" }));
  assert.throws(() => mobilePaymentMode({ MOBILE_CHECKOUT_MODE: "live" }));
});
test("native payment requests reject client price injection and missing acceptance", () => {
  const request = {
    attemptId: "11111111-1111-4111-8111-111111111111",
    lines: [{ destination: "japan", planId: "JP_1", quantity: 1 }],
    expectedTotal: 500,
    compatible: true,
    terms: true,
    legalVersion,
  };
  assert.equal(mobileCheckoutRequest.safeParse(request).success, true);
  for (const value of [
    { ...request, userId: "attacker" },
    { ...request, terms: false },
    { ...request, expectedTotal: 0 },
    { ...request, legalVersion: "old" },
  ])
    assert.equal(mobileCheckoutRequest.safeParse(value).success, false);
});
test("a verified intent must match owner, mode, amount, currency and binding", () => {
  const order = {
    order_id: "order",
    user_id: "owner",
    intent_id: "pi_bound",
    livemode: false,
    amount: 500,
    currency: "usd",
  };
  const intent = {
    id: "pi_bound",
    livemode: false,
    amount: 500,
    amount_received: 500,
    currency: "usd",
    status: "succeeded",
    metadata: {
      mts_order_id: "order",
      mts_user_id: "owner",
      mts_channel: "mobile",
    },
  };
  assert.equal(verifyMobilePayment(order, intent), "paid");
  for (const change of [
    { id: "pi_other" },
    { livemode: true },
    { currency: "eur" },
    { amount: 100 },
    { amount_received: 0 },
    { metadata: { ...intent.metadata, mts_user_id: "other" } },
  ])
    assert.throws(() => verifyMobilePayment(order, { ...intent, ...change }));
  assert.equal(
    verifyMobilePayment(order, {
      ...intent,
      status: "processing",
      amount_received: 0,
    }),
    "pending",
  );
});
