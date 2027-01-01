import { NextRequest, NextResponse } from "next/server";
import {
  paymentHeaders,
  paymentOrigin,
  checkoutDatabase,
} from "@/lib/payments/checkout-server";
import {
  metaCapiConfigured,
  metaSessionHash,
  queueMetaDelivery,
} from "@/lib/analytics/meta-capi-server";
import {
  metaCapiEventSchema,
  metaCustomerData,
  metaRequestBlocked,
  type MetaCapiEvent,
} from "@/lib/analytics/meta-capi-model";
import approved from "@/data/approved-catalog.json";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  const reply = (status: number) =>
    NextResponse.json(
      { accepted: status === 202 },
      { status, headers: paymentHeaders },
    );
  if (request.headers.get("origin") !== paymentOrigin()) return reply(403);
  if (!metaCapiConfigured() || metaRequestBlocked(request.headers))
    return reply(200);
  if (Number(request.headers.get("content-length")) > 4096) return reply(413);
  let event;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return reply(413);
    event = metaCapiEventSchema.parse(JSON.parse(raw));
  } catch {
    return reply(400);
  }
  const hash = metaSessionHash(request),
    user = metaCustomerData(request.headers, request.cookies);
  if (!hash || !user) return reply(200);
  const plans = approved.plans as Record<string, { visible: boolean }>;
  if (event.data.content_ids.some((id) => !plans[id]?.visible))
    return reply(400);
  try {
    const db = checkoutDatabase();
    const limit = await db.rpc("meta_capi_limit", {
      p_bucket: hash + ":" + new Date().toISOString().slice(0, 16),
      p_max: 60,
    });
    if (limit.error) return reply(503);
    if (limit.data !== true) return reply(429);
    const payload: MetaCapiEvent = {
      event_name: event.name,
      event_id: event.event_id,
      event_time: Math.floor(Date.now() / 1000),
      event_source_url: paymentOrigin() + event.path,
      action_source: "website",
      user_data: user,
      custom_data: event.data,
    };
    const r = await db.rpc("meta_capi_enqueue", {
      p_hash: hash,
      p_id: event.event_id,
      p_name: event.name,
      p_payload: payload,
    });
    if (r.error) return reply(503);
    if (r.data !== true) return reply(200);
    queueMetaDelivery();
    return reply(202);
  } catch {
    return reply(503);
  }
}
