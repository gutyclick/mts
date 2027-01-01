import { z } from "zod";
import { cartSchema } from "../cart.ts";
import { legalVersion } from "../legal-version.ts";

export function mobilePaymentMode(env: Record<string, string | undefined>) {
  const mode = env.MOBILE_CHECKOUT_MODE ?? "test";
  if (mode !== "test" && mode !== "live")
    throw new Error("Invalid mobile payment mode");
  if (mode === "live" && env.MOBILE_CHECKOUT_LIVE_ENABLED !== "true")
    throw new Error("Mobile live payments disabled");
  return mode;
}
export const mobileCheckoutRequest = z
  .object({
    attemptId: z.uuid(),
    lines: cartSchema.refine((lines) => lines.length > 0),
    expectedTotal: z.number().int().min(1).max(99999999),
    compatible: z.literal(true),
    terms: z.literal(true),
    legalVersion: z.literal(legalVersion),
  })
  .strict();

export type MobilePaymentBinding = {
  order_id: string;
  user_id: string;
  intent_id: string;
  livemode: boolean;
  amount: number;
  currency: string;
};
type Intent = {
  id: string;
  livemode: boolean;
  amount: number;
  amount_received: number;
  currency: string;
  status: string;
  metadata: Record<string, string>;
};
export function verifyMobilePayment(
  binding: MobilePaymentBinding,
  intent: Intent,
) {
  if (
    binding.intent_id !== intent.id ||
    binding.livemode !== intent.livemode ||
    binding.amount !== intent.amount ||
    binding.currency !== intent.currency ||
    intent.metadata.mts_order_id !== binding.order_id ||
    intent.metadata.mts_user_id !== binding.user_id ||
    intent.metadata.mts_channel !== "mobile" ||
    (intent.status === "succeeded" && intent.amount_received !== binding.amount)
  )
    throw new Error("Mobile payment mismatch");
  return intent.status === "succeeded"
    ? "paid"
    : intent.status === "canceled"
      ? "failed"
      : "pending";
}
