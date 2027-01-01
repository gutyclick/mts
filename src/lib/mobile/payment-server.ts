import "server-only";
import type Stripe from "stripe";
import { checkoutDatabase, checkoutStripe } from "../payments/checkout-server";
import { verifyMobilePayment, type MobilePaymentBinding } from "./payment-core";

export async function reconcileMobilePayment(
  binding: MobilePaymentBinding,
  eventId?: string,
) {
  const stripe = checkoutStripe(binding.livemode);
  const intent = await stripe.paymentIntents.retrieve(binding.intent_id);
  const status = verifyMobilePayment(binding, intent);
  const { data, error } = await checkoutDatabase().rpc(
    "record_mobile_payment",
    {
      p_order: binding.order_id,
      p_intent: intent.id,
      p_event: eventId ?? `mobile-reconcile:${intent.id}:${intent.status}`,
      p_status: status,
      p_amount: intent.amount,
      p_currency: intent.currency,
      p_live: intent.livemode,
      p_processing: intent.status === "processing",
    },
  );
  if (error) throw new Error("Mobile payment recording failed");
  return { status: String(data), paymentStatus: intent.status };
}
export async function handleMobileStripeEvent(event: Stripe.Event) {
  if (!event.type.startsWith("payment_intent.")) return null;
  const object = event.data.object;
  if (
    object.object !== "payment_intent" ||
    object.metadata.mts_channel !== "mobile"
  )
    return null;
  const { data, error } = await checkoutDatabase()
    .from("mobile_checkout_payments")
    .select("*")
    .eq("intent_id", object.id)
    .maybeSingle();
  // An event can arrive before the create request finishes binding: ask Stripe to retry.
  if (error || !data) throw new Error("Native payment binding unavailable");
  return reconcileMobilePayment(data as MobilePaymentBinding, event.id);
}
