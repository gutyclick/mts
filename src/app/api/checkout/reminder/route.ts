import { NextRequest, NextResponse } from "next/server";
import { cartReminderRequest } from "@/lib/cart-recovery/model";
import {
  browserCookie,
  privateHash,
  sha256,
  validBrowserToken,
} from "@/lib/payments/checkout-core";
import {
  checkoutDatabase,
  paymentHeaders,
  paymentOrigin,
} from "@/lib/payments/checkout-server";

/** Saves or removes the one reminder a buyer asked for. Never blocks checkout. */
export async function POST(request: NextRequest) {
  const reply = (body: unknown, status = 200) =>
    NextResponse.json(body, { status, headers: paymentHeaders });
  if (
    request.headers.get("origin") !== paymentOrigin() ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({ error: "invalid_request" }, 403);
  const browser = request.cookies.get(browserCookie)?.value,
    secret = process.env.CHECKOUT_REQUEST_SECRET;
  if (!validBrowserToken(browser))
    return reply({ error: "cookies_required" }, 409);
  if (!secret) return reply({ error: "unavailable" }, 503);
  const text = await request.text();
  if (text.length > 16384) return reply({ error: "invalid_request" }, 413);
  let body;
  try {
    body = cartReminderRequest.parse(JSON.parse(text));
  } catch {
    return reply({ error: "invalid_request" }, 400);
  }
  try {
    const db = checkoutDatabase();
    const result =
      body.action === "cancel"
        ? await db.rpc("cart_recovery_cancel", { p_browser: sha256(browser) })
        : await db.rpc("cart_recovery_save", {
            p_browser: sha256(browser),
            p_ip: privateHash(
              request.headers.get("x-vercel-forwarded-for") ??
                request.headers.get("x-forwarded-for") ??
                "local",
              secret,
            ),
            p_email: body.email,
            p_locale: body.locale,
            p_lines: body.lines,
            p_version: body.consent,
          });
    if (result.error) throw Error();
    return reply({ saved: body.action === "save" && result.data === true });
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
