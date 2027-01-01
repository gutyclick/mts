import { mobileJson, mobileSession } from "@/lib/mobile/server";

export async function GET(request: Request) {
  try {
    const session = await mobileSession(request);
    if (!session) return mobileJson({ error: "unauthorized" }, 401);
    const { client, user } = session;
    const [orders, purchases, esims] = await Promise.all([
      client
        .from("customer_orders")
        .select(
          "id,status,created_at,destination_name,destination_slug,plan_name,data_gb,days",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      client
        .from("checkout_orders")
        .select(
          "id,status,amount_total,payment_total,payment_currency,livemode,created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      client
        .from("customer_esims")
        .select("id,order_id,status,used_gb,usage_updated_at,expires_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (orders.error || esims.error || purchases.error)
      throw new Error("Records unavailable");
    return mobileJson({
      orders: orders.data,
      esims: esims.data,
      purchases: purchases.data,
    });
  } catch {
    return mobileJson({ error: "account_unavailable" }, 503);
  }
}
