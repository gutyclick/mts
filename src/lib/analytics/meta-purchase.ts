import { createHmac } from "node:crypto";
import { currencies } from "../currency.ts";
export const metaPurchaseStart = "2026-11-10T17:55:41.000Z";
export function metaPurchase(
  order: {
    id: string;
    status: string;
    livemode: boolean;
    created_at: string;
    amount_total: number;
    currency: string;
    payment_total: number | null;
    payment_currency: string | null;
  },
  secret: string | undefined,
) {
  if (
    order.status !== "paid" ||
    !order.livemode ||
    !secret ||
    secret.length < 32 ||
    !/^[0-9a-f-]{36}$/i.test(order.id) ||
    !Number.isFinite(Date.parse(order.created_at)) ||
    Date.parse(order.created_at) < Date.parse(metaPurchaseStart)
  )
    return null;
  const amount = order.payment_total ?? order.amount_total,
    currency = (order.payment_currency ?? order.currency).toUpperCase(),
    definition = currencies.find((c) => c.code === currency);
  if (!definition || !Number.isSafeInteger(amount) || amount <= 0) return null;
  return {
    event_id: createHmac("sha256", secret)
      .update("mts-meta-purchase-v1:" + order.id)
      .digest("hex"),
    value: amount / 10 ** definition.decimals,
    currency,
  };
}
