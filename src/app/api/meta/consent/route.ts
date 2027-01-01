import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { paymentHeaders, paymentOrigin } from "@/lib/payments/checkout-server";
import { saveMetaConsent } from "@/lib/analytics/meta-capi-server";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const reply = (accepted: boolean, status = 200) =>
    NextResponse.json({ accepted }, { status, headers: paymentHeaders });
  if (request.headers.get("origin") !== paymentOrigin())
    return reply(false, 403);
  if (Number(request.headers.get("content-length")) > 512)
    return reply(false, 413);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 512) return reply(false, 413);
    body = z
      .object({
        choice: z.enum(["yes", "no"]),
        expires: z.number().int().nonnegative(),
      })
      .strict()
      .parse(JSON.parse(raw));
    if (
      body.choice === "yes" &&
      (body.expires <= Date.now() || body.expires > Date.now() + 180 * 86400000)
    )
      return reply(false, 400);
  } catch {
    return reply(false, 400);
  }
  try {
    const response = reply(false);
    const accepted = await saveMetaConsent(
      request,
      response,
      body.choice === "yes" ? body.expires : 0,
    );
    // Preserve the cookie on the response whose body reports the actual permission.
    const result = reply(accepted);
    for (const cookie of response.cookies.getAll()) result.cookies.set(cookie);
    return result;
  } catch {
    return reply(false, 503);
  }
}
