import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { offerState } from "../src/lib/offer-calendar.ts";
const config = JSON.parse(
  fs.readFileSync("src/data/offers.config.json", "utf8"),
);
test("approved prices apply in PostgreSQL with private snapshots, publication guard and coupon isolation", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as 'select null::uuid';create function auth.jwt() returns jsonb language sql as 'select ''{}''::jsonb';create table admin_memberships(user_id uuid primary key);create table operational_email_events(id text primary key,email_id uuid,kind text,occurred_at timestamptz);create table refund_requests(id uuid primary key,order_id uuid,state text,amount int,currency text);create table refund_units(request_id uuid,unit_id uuid,amount int,active bool default true,held bool default true);`,
    );
    for (const file of [
      "20261024000100_catalog.sql",
      "20261024000200_customer_accounts.sql",
      "20261024000300_provider_bindings.sql",
      "20261025000100_retail_prices.sql",
      "20261025000300_test_checkout.sql",
      "20261025000400_checkout_recipient_and_elements.sql",
      "20261025000500_payment_holds.sql",
      "20261025000900_esim_fulfillment.sql",
      "20261026000100_live_checkout.sql",
      "20261026000900_currency_rates.sql",
      "20261026001000_checkout_currency_snapshots.sql",
      "20261027000300_simcoins.sql",
      "20261101000100_checkout_coupons.sql",
      "20261103000400_catalog_merchandising.sql",
      "20261103000500_catalog_simcoins_guard.sql",
      "20261105000100_business_portal.sql",
      "20261105000200_business_admin_only.sql",
      "20261105000300_business_commerce.sql",
      "20261109000100_approved_catalog_offers.sql",
    ]) {
      try {
        await db.exec(fs.readFileSync(`supabase/migrations/${file}`, "utf8"));
      } catch (e) {
        throw new Error(`${file}: ${e.message}`);
      }
    }
    await db.exec(
      `insert into catalog_destinations(slug,name,code,type,image,artwork_kind,is_published)values('europe-33-areas','{"es":"Europa","en":"Europe"}','EU-33','region','/flags/eu.svg','flag',true);insert into catalog_plans(id,destination_slug,name,allowance,data_gb,days,coverage_code,is_published,retail_price_cents)values('EU-33_10_30','europe-33-areas','Europe','10GB',10,30,'EU-33',true,1000);insert into provider_package_bindings(plan_id,provider_slug,package_code,volume_bytes,days)values('EU-33_10_30','EU-33_10_30','PKG',10737418240,30);insert into stripe_catalog_prices(plan_id,product_id,price_id,amount_cents,currency,livemode)values('EU-33_10_30','prod_test','price_test',2000,'usd',false);`,
    );
    const policies = [
      {
        plan_id: "EU-33_10_30",
        regular_cents: 2000,
        sale_cents: 1500,
        provider_cost_usd: 4.8,
        aliada_cents: 1450,
        socio_cents: 1300,
        premium_cents: 1200,
        offer_key: "Ancla",
        visible: true,
        public_metadata: {},
      },
    ];
    await db.query("select catalog_import_approved($1,$2)", [
      JSON.stringify(policies),
      JSON.stringify(config),
    ]);
    assert.equal(
      (await db.query("select catalog_effective_price('EU-33_10_30') p"))
        .rows[0].p,
      1500,
    );
    for (const time of [
      "2026-11-15T04:59:59Z",
      "2026-11-15T05:00:00Z",
      "2027-01-16T04:59:59Z",
      "2027-01-16T05:00:00Z",
    ]) {
      const sql = (await db.query("select catalog_offer_end('A',$1) e", [time]))
        .rows[0].e;
      assert.equal(
        sql?.toISOString() ?? null,
        offerState("A", new Date(time)).endsAt,
      );
    }
    const order = randomUUID();
    const result = await db.query(
      "select create_checkout_v3(false,$1,null,$2,$2,false,$3,$3,$3,$4,$5,$6) o",
      [
        order,
        "test@example.invalid",
        "a".repeat(64),
        "es",
        1500,
        JSON.stringify([
          {
            destination: "europe-33-areas",
            planId: "EU-33_10_30",
            quantity: 1,
          },
        ]),
      ],
    );
    assert.equal(result.rows[0].o.amount_total, 1500);
    const snapshot = (
      await db.query(
        "select provider_sku,provider_cost_usd,regular_unit_amount,unit_amount from checkout_order_items where order_id=$1",
        [order],
      )
    ).rows[0];
    assert.equal(snapshot.provider_sku, "EU-33_10_30");
    assert.equal(Number(snapshot.provider_cost_usd), 4.8);
    assert.equal(snapshot.regular_unit_amount, 2000);
    assert.equal(snapshot.unit_amount, 1500);
    await assert.rejects(
      db.query(
        "update checkout_order_items set provider_cost_usd=1 where order_id=$1",
        [order],
      ),
      /immutable_catalog_snapshot/,
    );
    await assert.rejects(
      db.query("select coupon_financial_snapshot($1,$2,$3,null)", [
        randomUUID(),
        JSON.stringify([{ planId: "EU-33_10_30", quantity: 1 }]),
        "USD",
      ]),
      /coupon_offer_not_stackable/,
    );
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select coupon_financial_snapshot($1,$2,$3,null)", [
        randomUUID(),
        "[]",
        "USD",
      ]),
      /permission denied/,
    );
    assert.equal(
      Number(
        (
          await db.query(
            "select retail_price_cents from catalog_effective_plans",
          )
        ).rows[0].retail_price_cents,
      ),
      1500,
    );
    await assert.rejects(
      db.query("select provider_cost_usd from catalog_price_policy"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select provider_cost_usd from checkout_order_items"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select catalog_import_approved($1,$2)", [
        JSON.stringify(policies),
        JSON.stringify(config),
      ]),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.exec(
      "insert into catalog_plans(id,destination_slug,name,allowance,data_gb,days,coverage_code,is_published,retail_price_cents)values('EU-33_UNAPPROVED','europe-33-areas','Unapproved','2GB',2,7,'EU-33',true,100);update catalog_plans set retail_price_cents=1 where id='EU-33_10_30'",
    );
    assert.equal(
      (
        await db.query(
          "select is_published from catalog_plans where id='EU-33_UNAPPROVED'",
        )
      ).rows[0].is_published,
      false,
    );
    assert.equal(
      (
        await db.query(
          "select retail_price_cents from catalog_plans where id='EU-33_10_30'",
        )
      ).rows[0].retail_price_cents,
      2000,
    );
    const actor = randomUUID(),
      company = randomUUID();
    await db.query("insert into auth.users(id)values($1)", [actor]);
    await db.query("insert into admin_memberships values($1)", [actor]);
    await db.query(
      "insert into b2b_organizations(id,name)values($1,'Agency')",
      [company],
    );
    for (const [tier, expected] of [
      ["aliada", 1450],
      ["socio", 1300],
      ["premium", 1200],
    ]) {
      await db.query("select catalog_set_b2b_tier($1,$2,$3)", [
        actor,
        company,
        tier,
      ]);
      assert.equal(
        (
          await db.query("select catalog_b2b_price('EU-33_10_30',$1) p", [
            company,
          ])
        ).rows[0].p,
        expected,
      );
    }
    const records = (await db.query("select b2b_admin_records($1) r", [actor]))
      .rows[0].r;
    assert.equal(
      records.companies.find((c) => c.id === company).pricing_tier,
      "premium",
    );
    await db.query(
      "update auth.users set email='agency@example.invalid',email_confirmed_at=now() where id=$1",
      [actor],
    );
    await db.exec(
      "create table auth.mfa_factors(user_id uuid,status text);create or replace function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;",
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      actor,
    ]);
    await db.query(
      "insert into b2b_memberships(company_id,user_id,role)values($1,$2,'owner')",
      [company, actor],
    );
    const catalog = (
      await db.query("select b2b_catalog($1,'europe-33-areas') c", [company])
    ).rows[0].c;
    assert.equal(catalog[0].net_price_cents, 1200);
    assert.equal(catalog[0].suggested_price_cents, 1500);
    await db.query("select catalog_set_b2b_tier($1,$2,'aliada')", [
      actor,
      company,
    ]);
    const trip = randomUUID(),
      request = randomUUID();
    await db.query(
      "insert into b2b_trips(id,company_id,created_by,name,destination_slug,departure,return_date,travelers,mode)values($1,$2,$3,'Europe trip','europe-33-areas','2027-01-01','2027-01-07',1,'individual')",
      [trip, company, actor],
    );
    await db.query(
      "insert into b2b_order_requests(id,company_id,trip_id,attempt_id,created_by,plan_id,plan_name,data_gb,days,quantity)values($1,$2,$3,$4,$5,'EU-33_10_30','Europe',10,30,1)",
      [request, company, trip, randomUUID(), actor],
    );
    await db.exec(
      "insert into simcoins_private_costs(plan_id,wholesale_unit_units,observed_at)values('EU-33_10_30',48000,now());update b2b_commerce_settings set stripe_enabled=true;",
    );
    await db.query("select b2b_commerce_admin($1,'publish_quote',$2)", [
      actor,
      JSON.stringify({
        request_id: request,
        version: 1,
        tax_cents: 0,
        valid_hours: 24,
      }),
    ]);
    const quote = (
      await db.query(
        "select unit_cents,provider_cost_usd from b2b_orders where request_id=$1",
        [request],
      )
    ).rows[0];
    assert.equal(quote.unit_cents, 1450);
    assert.equal(Number(quote.provider_cost_usd), 4.8);
    await db.exec(
      "update catalog_offer_config set config=jsonb_set(config,'{groups,Ancla,enabled}','false')",
    );
    assert.equal(
      (await db.query("select catalog_effective_price('EU-33_10_30') p"))
        .rows[0].p,
      2000,
    );
    await assert.rejects(
      db.query("select catalog_assert_order_available($1)", [order]),
      /price_changed/,
    );
  } finally {
    await db.close();
  }
});
