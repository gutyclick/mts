import { NextRequest, NextResponse } from "next/server";
import { adminSession } from "@/lib/admin/server";
import {
  checkoutDatabase,
  paymentHeaders,
} from "@/lib/payments/checkout-server";
export async function GET(request: NextRequest) {
  const reply = (data: unknown, status = 200) =>
    NextResponse.json(data, { status, headers: paymentHeaders });
  try {
    const s = await adminSession();
    if (!s.user) return reply({ error: "unauthorized" }, 401);
    if (s.needsMfa) return reply({ error: "mfa_required" }, 428);
    if (!s.admin) return reply({ error: "forbidden" }, 403);
    const days = request.nextUrl.searchParams.get("days") ?? "30";
    if (!["1", "7", "30"].includes(days))
      return reply({ error: "invalid" }, 400);
    const args = { p_actor: s.user.id, p_days: Number(days) };
    const [summary, checkout, countries, recovery] = await Promise.all([
      checkoutDatabase().rpc("admin_analytics", args),
      checkoutDatabase().rpc("admin_checkout_analytics", args),
      checkoutDatabase().rpc("admin_country_analytics", args),
      checkoutDatabase().rpc("admin_cart_recovery", args),
    ]);
    if (summary.error || checkout.error) throw Error();
    // The existing report stays available if only an optional section fails.
    return reply({
      ...summary.data,
      checkoutFunnel: checkout.data,
      countries: countries.error ? null : countries.data,
      recovery: recovery.error ? null : recovery.data,
    });
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
