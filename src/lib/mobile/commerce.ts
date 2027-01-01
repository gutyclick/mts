import "server-only";
import { cartSchema, cartTotal, type CartLine } from "../cart";
import { resolveCart } from "../cart-server";
import { getDestinations, getPlanOptions } from "../catalog-server";
import { legalVersion } from "../legal-version";
import { paymentEnvironment } from "../payments/checkout-mode";
import { mobilePaymentMode } from "./payment-core";

export function mobilePaymentConfig() {
  const mode = mobilePaymentMode(process.env);
  const config = paymentEnvironment(process.env, mode);
  const enabled =
    process.env.MOBILE_CHECKOUT_ENABLED === "true" &&
    config.enabled &&
    new RegExp(`^pk_${mode}_`).test(config.publicKey) &&
    new RegExp(`^(sk|rk)_${mode}_`).test(config.secret) &&
    (!config.live ||
      !process.env.VERCEL_ENV ||
      process.env.VERCEL_ENV === "production");
  return { ...config, enabled };
}
export async function mobileCart(input: unknown) {
  const lines = cartSchema.parse(input);
  const destinations = await getDestinations();
  for (const slug of new Set(lines.map((line) => line.destination))) {
    const destination = destinations.find((item) => item.slug === slug);
    if (!destination) throw new Error("unavailable_plan");
    const allowed = new Set(
      (await getPlanOptions(destination)).map((plan) => plan.id),
    );
    if (
      lines.some(
        (line) => line.destination === slug && !allowed.has(line.planId),
      )
    )
      throw new Error("unavailable_plan");
  }
  const cart = await resolveCart(lines as CartLine[]);
  const total = cartTotal(cart);
  if (lines.length && total === null) throw new Error("unavailable_plan");
  let payments = { enabled: false, mode: "test", publicKey: "" };
  try {
    const config = mobilePaymentConfig();
    payments = {
      enabled: config.enabled,
      mode: config.mode,
      publicKey: config.enabled ? config.publicKey : "",
    };
  } catch {
    /* Disabled on configuration errors. */
  }
  return {
    ...cart,
    total: total ?? 0,
    currency: "USD",
    legalVersion,
    payments,
  };
}
