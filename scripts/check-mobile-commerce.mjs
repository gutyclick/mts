import { createClient } from "@supabase/supabase-js";
import { readFileSync, writeFileSync } from "node:fs";
process.loadEnvFile(".env.local");
const enable = process.argv.includes("--enable-test");
const configured = Boolean(
  process.env.SUPABASE_URL &&
  process.env.SUPABASE_CHECKOUT_SECRET_KEY?.startsWith("sb_secret_") &&
  /^(sk|rk)_test_/.test(process.env.STRIPE_TEST_SECRET_KEY ?? "") &&
  /^pk_test_/.test(process.env.STRIPE_TEST_PUBLISHABLE_KEY ?? "") &&
  (process.env.CHECKOUT_REQUEST_SECRET?.length ?? 0) >= 32,
);
if (!configured) {
  console.error(
    "Missing server-side test payment configuration. No changes made.",
  );
  process.exit(1);
}
const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_CHECKOUT_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const binding = await db
  .from("mobile_checkout_payments")
  .select("order_id")
  .limit(0);
if (binding.error) {
  console.error("Mobile database migration is not active. No changes made.");
  process.exit(1);
}
const prices = await db
  .from("stripe_catalog_prices")
  .select("plan_id", { count: "exact", head: true })
  .eq("livemode", false);
if (prices.error || !prices.count) {
  console.error("Stripe test catalog needs synchronization. No changes made.");
  process.exit(1);
}
console.log(
  `Mobile database available; ${prices.count} test price bindings. No payments or eSIM issued.`,
);
if (enable) {
  let content = readFileSync(".env.local", "utf8");
  for (const [key, value] of Object.entries({
    MOBILE_CHECKOUT_ENABLED: "true",
    MOBILE_CHECKOUT_MODE: "test",
    STRIPE_TEST_CHECKOUT_ENABLED: "true",
  })) {
    const expression = new RegExp(`^${key}=.*$`, "m");
    content = expression.test(content)
      ? content.replace(expression, `${key}=${value}`)
      : `${content.trimEnd()}\n${key}=${value}\n`;
  }
  writeFileSync(".env.local", content, { mode: 0o600 });
  console.log(
    "Native TEST checkout enabled locally. Restart the local backend. Live settings unchanged.",
  );
}
