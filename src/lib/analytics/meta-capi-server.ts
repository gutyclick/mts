import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { after, type NextRequest, type NextResponse } from "next/server";
import { checkoutDatabase, paymentOrigin } from "../payments/checkout-server";
import { metaBridgePath } from "./meta-pixel";
import { metaPurchase } from "./meta-purchase";
import {
  metaCapiCookie,
  metaCustomerData,
  metaRequestBlocked,
  deliverMetaEvent,
  type MetaCapiEvent,
} from "./meta-capi-model";

export function metaCapiConfigured() {
  return (
    process.env.META_CAPI_ENABLED === "true" &&
    (process.env.META_CAPI_ACCESS_TOKEN?.trim().length ?? 0) >= 30 &&
    (process.env.ANALYTICS_HASH_SECRET?.length ?? 0) >= 32 &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production")
  );
}
export function metaSessionHash(request: NextRequest) {
  const token = request.cookies.get(metaCapiCookie)?.value;
  return /^[a-f0-9]{64}$/.test(token ?? "") && process.env.ANALYTICS_HASH_SECRET
    ? createHmac("sha256", process.env.ANALYTICS_HASH_SECRET)
        .update("mts-meta-session:" + token)
        .digest("hex")
    : null;
}
export async function saveMetaConsent(
  request: NextRequest,
  response: NextResponse,
  expires: number,
) {
  const db = checkoutDatabase();
  let token = request.cookies.get(metaCapiCookie)?.value;
  const oldHash = metaSessionHash(request);
  if (!expires || metaRequestBlocked(request.headers)) {
    if (oldHash) {
      const r = await db.rpc("meta_capi_consent", {
        p_hash: oldHash,
        p_expires: null,
      });
      if (r.error) throw Error("consent_unavailable");
    }
    response.cookies.set(metaCapiCookie, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return false;
  }
  if (!metaCapiConfigured()) return false;
  if (!oldHash) {
    const address =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const bucket = createHmac("sha256", process.env.ANALYTICS_HASH_SECRET!)
      .update(
        "mts-meta-grants:" +
          address +
          ":" +
          new Date().toISOString().slice(0, 13),
      )
      .digest("hex");
    const limited = await db.rpc("meta_capi_limit", {
      p_bucket: bucket,
      p_max: 50,
    });
    if (limited.error || limited.data !== true) return false;
    token = randomBytes(32).toString("hex");
  }
  const hash = createHmac("sha256", process.env.ANALYTICS_HASH_SECRET!)
    .update("mts-meta-session:" + token)
    .digest("hex");
  const r = await db.rpc("meta_capi_consent", {
    p_hash: hash,
    p_expires: new Date(expires).toISOString(),
  });
  if (r.error || r.data !== true) throw Error("consent_unavailable");
  response.cookies.set(metaCapiCookie, token!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  });
  return true;
}
export async function attachMetaCheckout(request: NextRequest, order: string) {
  if (!metaCapiConfigured() || metaRequestBlocked(request.headers)) return;
  const hash = metaSessionHash(request),
    user = metaCustomerData(request.headers, request.cookies);
  if (!hash || !user) return;
  try {
    await checkoutDatabase()
      .rpc("meta_capi_attach", {
        p_hash: hash,
        p_order: order,
        p_user_data: user,
      })
      .abortSignal(AbortSignal.timeout(2000));
  } catch {
    /* Measurement never fails a payment. */
  }
}
export function queueMetaDelivery() {
  if (!metaCapiConfigured()) return;
  try {
    after(async () => {
      try {
        await runMetaCapiWorker();
      } catch {
        /* Scheduled retry owns durable events. */
      }
    });
  } catch {
    /* Cron also drains the outbox. */
  }
}
type PaidOrder = Parameters<typeof metaPurchase>[0] & { paid_at: string };
export async function runMetaCapiWorker() {
  if (!metaCapiConfigured()) return { configured: false, sent: 0, failed: 0 };
  const db = checkoutDatabase();
  const paid = await db.rpc("meta_capi_paid_orders");
  if (paid.error) throw Error("meta_queue_unavailable");
  for (const row of (paid.data ?? []) as {
    session_hash: string;
    user_data: Record<string, string>;
    purchase_order: PaidOrder;
  }[]) {
    const purchase = metaPurchase(
      row.purchase_order,
      process.env.ANALYTICS_HASH_SECRET,
    );
    if (!purchase) continue;
    const { event_id, ...data } = purchase;
    const payload: MetaCapiEvent = {
      event_name: "Purchase",
      event_id,
      event_time: Math.floor(Date.parse(row.purchase_order.paid_at) / 1000),
      event_source_url: paymentOrigin() + metaBridgePath,
      action_source: "website",
      user_data: row.user_data,
      custom_data: data,
    };
    const r = await db.rpc("meta_capi_enqueue", {
      p_hash: row.session_hash,
      p_id: event_id,
      p_name: "Purchase",
      p_payload: payload,
      p_order: row.purchase_order.id,
    });
    if (r.error) throw Error("meta_queue_unavailable");
  }
  const claimed = await db.rpc("meta_capi_claim");
  if (claimed.error) throw Error("meta_queue_unavailable");
  let sent = 0,
    failed = 0;
  await Promise.all(
    (
      (claimed.data ?? []) as {
        event_id: string;
        session_hash: string;
        lease_token: string;
        payload: MetaCapiEvent;
      }[]
    ).map(async (row) => {
      // Do not send events withdrawn/expired after being claimed by this worker.
      const current = await db
        .from("meta_capi_events")
        .select("state,lease_token")
        .eq("event_id", row.event_id)
        .maybeSingle();
      const grant = await db
        .from("meta_capi_grants")
        .select("expires_at")
        .eq("session_hash", row.session_hash)
        .maybeSingle();
      if (
        current.error ||
        grant.error ||
        current.data?.state !== "sending" ||
        current.data?.lease_token !== row.lease_token ||
        !grant.data ||
        Date.parse(grant.data.expires_at) <= Date.now()
      )
        return;
      const result = await deliverMetaEvent(
        row.payload,
        process.env.META_CAPI_ACCESS_TOKEN!.trim(),
      );
      const ack = await db.rpc("meta_capi_finish", {
        p_id: row.event_id,
        p_lease: row.lease_token,
        p_outcome: result.outcome,
        p_error: result.error ?? null,
      });
      if (result.outcome === "sent" && !ack.error) sent++;
      else failed++;
    }),
  );
  return { configured: true, sent, failed };
}
