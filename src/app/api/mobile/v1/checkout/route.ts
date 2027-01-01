import { z } from "zod";
import { queueOrderCountry } from "@/lib/analytics/country-server";
import { mobileJson, mobileSession } from "@/lib/mobile/server";
import { mobileCart, mobilePaymentConfig } from "@/lib/mobile/commerce";
import { mobileCheckoutRequest } from "@/lib/mobile/payment-core";
import {
  checkoutDatabase,
  checkoutStripe,
} from "@/lib/payments/checkout-server";
import { privateHash, sha256 } from "@/lib/payments/checkout-core";
import { catalogPreviewEnabled } from "@/lib/catalog-preview";
import { reconcileMobilePayment } from "@/lib/mobile/payment-server";

export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const session = await mobileSession(request);
    if (!session) return mobileJson({ error: "unauthorized" }, 401);
    if (!session.user.email || !session.user.emailConfirmed)
      return mobileJson({ error: "verify_email" }, 403);
    const config = mobilePaymentConfig();
    if (!config.enabled || catalogPreviewEnabled(process.env))
      return mobileJson({ error: "payments_unavailable" }, 503);
    const text = await request.text();
    if (text.length > 16000)
      return mobileJson({ error: "invalid_request" }, 413);
    const parsed = mobileCheckoutRequest.safeParse(JSON.parse(text));
    if (!parsed.success) return mobileJson({ error: "invalid_request" }, 400);
    const body = parsed.data;
    const quote = await mobileCart(body.lines);
    if (quote.total !== body.expectedTotal)
      return mobileJson({ error: "price_changed" }, 409);
    const secret = process.env.CHECKOUT_REQUEST_SECRET;
    if (!secret || secret.length < 32) throw new Error("Checkout unavailable");
    const db = checkoutDatabase();
    const email = session.user.email.toLowerCase();
    const fingerprint = sha256(
      JSON.stringify({
        channel: "mobile-v1",
        user: session.user.id,
        email,
        mode: config.mode,
        total: quote.total,
        legalVersion: body.legalVersion,
        lines: [...body.lines].sort((a, b) => a.planId.localeCompare(b.planId)),
      }),
    );
    const created = await db.rpc("create_checkout_v3", {
      p_livemode: config.live,
      p_id: body.attemptId,
      p_user_id: session.user.id,
      p_billing_email: email,
      p_recipient_email: email,
      p_marketing_opt_in: false,
      p_browser_hash: privateHash(
        `mobile:${session.user.id}:${body.attemptId}`,
        secret,
      ),
      p_ip_hash: privateHash(
        request.headers.get("x-vercel-forwarded-for") ??
          request.headers.get("x-forwarded-for") ??
          session.user.id,
        secret,
      ),
      p_fingerprint: fingerprint,
      p_locale: "es",
      p_expected_total: quote.total,
      p_lines: body.lines,
    });
    if (created.error) {
      const code = [
        "price_changed",
        "unavailable_plan",
        "attempt_conflict",
        "checkout_rate_limit",
      ].find((code) => created.error!.message.includes(code));
      return mobileJson(
        { error: code ?? "payments_unavailable" },
        code === "checkout_rate_limit" ? 429 : 409,
      );
    }
    const order = created.data;
    if (
      order.user_id !== session.user.id ||
      order.livemode !== config.live ||
      order.stripe_session_id
    )
      throw new Error("Order mismatch");
    queueOrderCountry(request, order.id);
    if (order.status === "paid")
      return mobileJson({ orderId: order.id, paid: true });
    if (order.status !== "pending")
      return mobileJson({ error: "checkout_expired" }, 409);
    const legal = await db
      .from("checkout_legal_acceptances")
      .upsert(
        { order_id: order.id, version: body.legalVersion, locale: "es" },
        { onConflict: "order_id,version", ignoreDuplicates: true },
      );
    if (legal.error) throw new Error("Legal acceptance unavailable");
    const prepared = await db.rpc("prepare_checkout_payment", {
      p_id: order.id,
      p_currency: "USD",
      p_quote: null,
      p_expected: quote.total,
    });
    if (prepared.error) throw new Error("Payment snapshot unavailable");
    const items = await db
      .from("checkout_order_items")
      .select(
        "plan_id,stripe_price_id,unit_amount,regular_unit_amount,quantity,payment_unit_amount",
      )
      .eq("order_id", order.id);
    if (items.error || !items.data?.length)
      throw new Error("Order items unavailable");
    const stripe = checkoutStripe(config.live);
    for (const item of items.data) {
      const price = await stripe.prices.retrieve(item.stripe_price_id);
      if (
        !price.active ||
        price.livemode !== config.live ||
        price.currency !== "usd" ||
        price.unit_amount !== (item.regular_unit_amount ?? item.unit_amount) ||
        price.metadata.mts_plan_id !== item.plan_id ||
        item.payment_unit_amount !== item.unit_amount
      )
        throw new Error("Stripe price mismatch");
    }
    const intent = order.stripe_payment_intent
      ? await stripe.paymentIntents.retrieve(order.stripe_payment_intent)
      : await stripe.paymentIntents.create(
          {
            amount: quote.total,
            currency: "usd",
            allowed_payment_method_types: ["card"],
            receipt_email: email,
            metadata: {
              mts_order_id: order.id,
              mts_user_id: session.user.id,
              mts_channel: "mobile",
            },
          },
          { idempotencyKey: `mts_mobile_${order.id}` },
        );
    if (
      intent.livemode !== config.live ||
      intent.amount !== quote.total ||
      intent.currency !== "usd" ||
      intent.metadata.mts_order_id !== order.id ||
      intent.metadata.mts_user_id !== session.user.id ||
      intent.metadata.mts_channel !== "mobile"
    )
      throw new Error("Intent mismatch");
    if (!intent.client_secret || intent.status === "canceled")
      return mobileJson({ error: "checkout_expired" }, 409);
    const binding = await db.rpc("bind_mobile_payment", {
      p_order: order.id,
      p_user: session.user.id,
      p_intent: intent.id,
      p_amount: intent.amount,
      p_currency: intent.currency,
      p_live: intent.livemode,
    });
    if (binding.error || binding.data !== true)
      throw new Error("Native payment binding unavailable");
    const nativeBinding = {
      order_id: order.id,
      user_id: session.user.id,
      intent_id: intent.id,
      amount: intent.amount,
      currency: intent.currency,
      livemode: intent.livemode,
    };
    if (intent.status === "succeeded" || intent.status === "processing") {
      const result = await reconcileMobilePayment(nativeBinding);
      return mobileJson({
        orderId: order.id,
        paid: result.status === "paid",
        processing: true,
      });
    }
    if (Date.parse(order.created_at) < Date.now() - 60 * 60 * 1000) {
      // Do not invite another payment until Stripe has canceled the old intent.
      await stripe.paymentIntents.cancel(
        intent.id,
        {},
        { idempotencyKey: `mts_mobile_expire_${order.id}` },
      );
      await reconcileMobilePayment(nativeBinding);
      return mobileJson({ error: "checkout_expired" }, 409);
    }
    return mobileJson({
      orderId: order.id,
      clientSecret: intent.client_secret,
      publicKey: config.publicKey,
      mode: config.mode,
      amount: quote.total,
      currency: "USD",
    });
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof z.ZodError)
      return mobileJson({ error: "invalid_request" }, 400);
    return mobileJson({ error: "payments_unavailable" }, 503);
  }
}
