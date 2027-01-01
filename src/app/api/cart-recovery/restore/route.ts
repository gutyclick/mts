import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cartSchema } from "@/lib/cart";
import { validRecoveryToken } from "@/lib/cart-recovery/model";
import {
  checkoutDatabase,
  paymentHeaders,
  paymentOrigin,
} from "@/lib/payments/checkout-server";

const input = z.object({ id: z.uuid(), token: z.string().length(64) }).strict();
/** Returns plan references only: no email, order, account or QR. */
export async function POST(request: NextRequest) {
  const reply = (body: unknown, status = 200) =>
    NextResponse.json(body, { status, headers: paymentHeaders });
  if (request.headers.get("origin") !== paymentOrigin())
    return reply({ error: "invalid_request" }, 403);
  const secret = process.env.CHECKOUT_REQUEST_SECRET;
  if (!secret) return reply({ error: "unavailable" }, 503);
  const text = await request.text();
  if (text.length > 1024) return reply({ error: "invalid_request" }, 413);
  let body;
  try {
    body = input.parse(JSON.parse(text));
  } catch {
    return reply({ error: "invalid_request" }, 400);
  }
  if (!validRecoveryToken(body.id, "restore", body.token, secret))
    return reply({ error: "expired" }, 404);
  try {
    const { data, error } = await checkoutDatabase().rpc(
      "cart_recovery_restore",
      { p_id: body.id },
    );
    if (error) throw Error();
    const lines = cartSchema.safeParse(data);
    return lines.success
      ? reply({ lines: lines.data })
      : reply({ error: "expired" }, 404);
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
