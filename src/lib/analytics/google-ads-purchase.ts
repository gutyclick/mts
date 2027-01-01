import { createHmac } from "node:crypto";
import { currencies, currencyCode } from "../currency.ts";
export const googleAdsPurchaseStart = "2026-10-28T02:38:08.000Z";
export function googleAdsPurchase(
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
    Date.parse(order.created_at) < Date.parse(googleAdsPurchaseStart)
  )
    return null;
  const amount = order.payment_total ?? order.amount_total;
  const currency = currencyCode(
    (order.payment_currency ?? order.currency).toUpperCase(),
  );
  const definition = currencies.find((c) => c.code === currency);
  if (!definition || !Number.isSafeInteger(amount) || amount <= 0) return null;
  return {
    transaction_id: createHmac("sha256", secret)
      .update("mts-google-ads-purchase-v1:" + order.id)
      .digest("hex"),
    value: amount / 10 ** definition.decimals,
    currency: definition.code,
  };
}
