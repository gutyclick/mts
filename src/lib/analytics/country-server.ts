import "server-only";
import { after } from "next/server";
import { checkoutDatabase } from "../payments/checkout-server";
import { requestCountry } from "./country";

/** Optional measurement: runs after the response and can never delay or fail a payment. */
export function queueOrderCountry(request: Request, orderId: string) {
  const country = requestCountry(request.headers);
  if (!country) return;
  try {
    after(async () => {
      try {
        await checkoutDatabase()
          .from("checkout_order_countries")
          .upsert(
            { order_id: orderId, country },
            { onConflict: "order_id", ignoreDuplicates: true },
          )
          .abortSignal(AbortSignal.timeout(3000));
      } catch {
        /* The report shows this order as unknown. */
      }
    });
  } catch {
    /* Scheduling failure is also optional. */
  }
}
