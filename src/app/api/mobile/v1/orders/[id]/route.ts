import { after } from "next/server";
import { z } from "zod";
import { mobileJson, mobileSession } from "@/lib/mobile/server";
import { checkoutDatabase } from "@/lib/payments/checkout-server";
import { reconcileMobilePayment } from "@/lib/mobile/payment-server";
import { runFulfillmentWorker } from "@/lib/fulfillment/server";
export const maxDuration = 60;
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await mobileSession(request);
    if (!session) return mobileJson({ error: "unauthorized" }, 401);
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success)
      return mobileJson({ error: "not_found" }, 404);
    const owned = await session.client
      .from("checkout_orders")
      .select(
        "id,status,livemode,amount_total,payment_total,payment_currency,created_at",
      )
      .eq("id", id)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (owned.error) throw new Error("Order unavailable");
    if (!owned.data) return mobileJson({ error: "not_found" }, 404);
    let order = owned.data;
    const db = checkoutDatabase();
    if (order.status === "pending") {
      const binding = await db
        .from("mobile_checkout_payments")
        .select("*")
        .eq("order_id", id)
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (binding.error) throw new Error("Payment unavailable");
      if (binding.data) {
        const result = await reconcileMobilePayment(binding.data);
        order = { ...order, status: result.status };
      }
    }
    const units = await db
      .from("esim_fulfillments")
      .select("state")
      .eq("order_id", id);
    if (units.error) throw new Error("Delivery unavailable");
    if (order.status === "paid" && order.livemode)
      after(async () => {
        try {
          await runFulfillmentWorker();
        } catch {
          /* Scheduled worker retries. */
        }
      });
    return mobileJson({ order, delivery: units.data ?? [] });
  } catch {
    return mobileJson({ error: "order_unavailable" }, 503);
  }
}
