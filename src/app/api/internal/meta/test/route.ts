import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { workerAuthorized } from "@/lib/payments/worker-auth";
import { paymentHeaders, paymentOrigin } from "@/lib/payments/checkout-server";
import {
  deliverMetaEvent,
  type MetaCapiEvent,
} from "@/lib/analytics/meta-capi-model";
import { metaBridgePath } from "@/lib/analytics/meta-pixel";
export const runtime = "nodejs";
export const maxDuration = 60;
// Operator-only smoke test. Requires the worker credential and an explicit Meta
// test code; the caller cannot supply event amounts, customer data or live events.
export async function POST(request: NextRequest) {
  if (!(await workerAuthorized(request)))
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: paymentHeaders },
    );
  const reply = (body: unknown, status = 200) =>
    NextResponse.json(body, { status, headers: paymentHeaders });
  let code: string;
  try {
    const raw = await request.text();
    if (raw.length > 128) throw Error();
    const body = JSON.parse(raw);
    if (
      Object.keys(body).length !== 1 ||
      typeof body.code !== "string" ||
      !/^TEST[A-Z0-9]{3,30}$/.test(body.code)
    )
      throw Error();
    code = body.code;
  } catch {
    return reply({ error: "invalid_test_code" }, 400);
  }
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  if (!token || token.length < 30)
    return reply({ error: "token_unavailable" }, 503);
  const results = [];
  for (const name of [
    "ViewContent",
    "AddToCart",
    "InitiateCheckout",
    "Purchase",
  ] as const) {
    const event: MetaCapiEvent = {
      event_name: name,
      event_id: "mts-capi-test-" + randomUUID(),
      event_time: Math.floor(Date.now() / 1000),
      action_source: "website",
      event_source_url: paymentOrigin() + metaBridgePath,
      user_data: {
        client_ip_address: "192.0.2.1",
        client_user_agent: "MyTripSIM CAPI integration test",
        fbp: "fb.1." + Date.now() + ".123456789",
      },
      custom_data: {
        value: 15,
        currency: "USD",
        content_ids: ["EU-33_10_30"],
        content_type: "product",
        num_items: 1,
      },
    };
    results.push({
      event: name,
      ...(await deliverMetaEvent(event, token, code)),
    });
  }
  return reply(
    { mode: "test_only", results },
    results.every((r) => r.outcome === "sent") ? 200 : 502,
  );
}
