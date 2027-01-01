// Explicit release command; never buys eSIMs or modifies historical orders.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import {
  buildStripeCatalog,
  syncStripeCatalog,
  liveSecret,
  testSecret,
} from "./lib/stripe-catalog.mjs";
const args = process.argv.slice(2);
assert.ok(
  args.every((a) => ["--apply", "--live"].includes(a)),
  "Unknown option",
);
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const source = read("private-data/pricing-audit/november-2026/source.json");
const manifest = read("src/data/approved-catalog.json");
assert.equal(
  createHash("sha256")
    .update(
      fs.readFileSync(
        "private-data/pricing-audit/november-2026/approved-source.csv",
      ),
    )
    .digest("hex"),
  manifest.sourceSha256,
  "Source differs from public manifest; reimport the CSV",
);
for (const r of source) {
  const p = manifest.plans[r.provider_sku];
  assert.ok(p);
  assert.equal(p.regularPriceCents, r.regular_cents);
  assert.equal(p.salePriceCents, r.sale_cents);
  assert.equal(p.visible, r.approved_visible);
}
const config = read("src/data/offers.config.json");
const rows = source.map((r) => ({
  plan_id: r.provider_sku,
  regular_cents: r.regular_cents,
  sale_cents: r.sale_cents,
  provider_cost_usd: Number(r.provider_cost_usd),
  aliada_cents: r.aliada_cents,
  socio_cents: r.socio_cents,
  premium_cents: r.premium_cents,
  offer_key: r.offer_key,
  visible: r.approved_visible,
  public_metadata: manifest.plans[r.provider_sku],
}));
const folder = "private-data/pricing-audit/november-2026";
fs.writeFileSync(
  `${folder}/release-payload.json`,
  JSON.stringify({ p_rows: rows, p_config: config }, null, 2) + "\n",
);
if (!args.includes("--apply")) {
  console.log(
    `Prepared ${rows.length} policies. No remote writes. Apply the migration and deploy the matching application before enabling checkout; --apply synchronizes base Stripe prices and imports policy atomically.`,
  );
} else {
  try {
    if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
    const live = args.includes("--live");
    const secret = live
      ? liveSecret(process.env.STRIPE_LIVE_SECRET_KEY)
      : testSecret(process.env.STRIPE_TEST_SECRET_KEY);
    const stripe = new Stripe(secret, { maxNetworkRetries: 2, timeout: 20000 });
    const db = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_CHECKOUT_SECRET_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    // Readiness check before creating Stripe records.
    const check = await db
      .from("catalog_price_policy")
      .select("plan_id")
      .limit(1);
    if (check.error) throw Error("migration_required");
    const plans = read("src/data/plans.json");
    const destinations = read("src/data/destinations.json");
    const projected = Object.fromEntries(
      Object.entries(plans).map(([slug, items]) => [
        slug,
        items
          .filter((p) => manifest.plans[p.id]?.visible)
          .map((p) => ({
            ...p,
            retailPriceCents: manifest.plans[p.id].regularPriceCents,
          })),
      ]),
    );
    const selected = destinations.filter((d) => projected[d.slug]?.length);
    const catalog = buildStripeCatalog(selected, projected);
    const bindings = await syncStripeCatalog(
      stripe,
      catalog,
      (done, total) => console.log(`Stripe ${done}/${total}`),
      live,
    );
    const p_bindings = bindings.map((b) => ({
      plan_id: b.planId,
      product_id: b.productId,
      price_id: b.priceId,
      amount_cents: b.unitAmount,
      currency: "usd",
      livemode: live,
    }));
    const imported = await db.rpc("catalog_import_approved", {
      p_rows: rows,
      p_config: config,
      p_bindings,
    });
    if (imported.error) throw Error("import_failed");
    fs.writeFileSync(
      `${folder}/${live ? "live" : "test"}-release.json`,
      JSON.stringify(
        {
          at: new Date().toISOString(),
          sourceSha256: manifest.sourceSha256,
          bindings: p_bindings,
        },
        null,
        2,
      ) + "\n",
    );
    console.log(
      `Imported approved policy and ${bindings.length} base bindings. Offers resolve at request time; no rotating Stripe sync or scheduler is required.`,
    );
  } catch {
    console.error(
      "Release failed. Verify migration, credentials and connectivity. No credentials printed. Stripe preparation is resumable.",
    );
    process.exitCode = 1;
  }
}
