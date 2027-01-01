import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

test("native payment bindings isolate owners, enforce snapshots and enqueue delivery only once", async () => {
  const db = new PGlite(),
    owner = randomUUID(),
    other = randomUUID(),
    order = randomUUID();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);grant usage on schema auth to authenticated;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;",
    );
    for (const file of [
      "20261024000100_catalog.sql",
      "20261024000200_customer_accounts.sql",
      "20261024000300_provider_bindings.sql",
      "20261025000100_retail_prices.sql",
      "20261025000300_test_checkout.sql",
      "20261025000400_checkout_recipient_and_elements.sql",
      "20261025000900_esim_fulfillment.sql",
    ])
      await db.exec(
        readFileSync(
          new URL(`../supabase/migrations/${file}`, import.meta.url),
          "utf8",
        ),
      );
    await db.exec(
      "alter table checkout_orders add payment_total integer, add payment_currency text, add payment_in_progress boolean default false;alter table checkout_order_items add payment_unit_amount integer;",
    );
    await db.exec(
      readFileSync(
        new URL(
          "../supabase/migrations/20261108000100_mobile_native_payments.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.query("insert into auth.users values($1),($2)", [owner, other]);
    await db.exec(
      "insert into catalog_destinations(slug,name,code,type,image,artwork_kind,is_published)values('panama','{\"es\":\"Panamá\",\"en\":\"Panama\"}','PA','country','/flags/pa.svg','flag',true);insert into catalog_plans(id,destination_slug,name,allowance,data_gb,days,coverage_code,is_published,retail_price_cents)values('PA1','panama','Panama','1GB',1,7,'PA',true,400);insert into provider_package_bindings(plan_id,provider_slug,package_code,volume_bytes,days)values('PA1','PA1','PKG123',1073741824,7);",
    );
    await db.query(
      "insert into checkout_orders(id,user_id,recipient_email,browser_hash,ip_hash,fingerprint,locale,amount_total,payment_total,payment_currency)values($1,$2,'test@example.invalid',repeat('a',64),repeat('b',64),repeat('c',64),'es',800,800,'USD')",
      [order, owner],
    );
    await db.query(
      "insert into checkout_order_items(order_id,plan_id,destination_slug,destination_name,plan_name,data_gb,days,quantity,unit_amount,payment_unit_amount,stripe_price_id)values($1,'PA1','panama','{\"es\":\"Panamá\",\"en\":\"Panama\"}','Panama',1,7,2,400,400,'price_test')",
      [order],
    );
    const bind = (
      user = owner,
      intent = "pi_test",
      amount = 800,
      currency = "usd",
      live = false,
    ) =>
      db.query("select bind_mobile_payment($1,$2,$3,$4,$5,$6)", [
        order,
        user,
        intent,
        amount,
        currency,
        live,
      ]);
    await assert.rejects(bind(other), /payment_mismatch/);
    await assert.rejects(bind(owner, "pi_test", 100), /payment_mismatch/);
    await assert.rejects(
      bind(owner, "pi_test", 800, "eur"),
      /payment_mismatch/,
    );
    await assert.rejects(
      bind(owner, "pi_test", 800, "usd", true),
      /payment_mismatch/,
    );
    await bind();
    await bind();
    await assert.rejects(bind(owner, "pi_other"), /payment_mismatch/);
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select * from mobile_checkout_payments"),
      /permission denied/,
    );
    await assert.rejects(bind(), /permission denied/);
    await db.exec("reset role");
    const record = (event, status = "paid", intent = "pi_test", amount = 800) =>
      db.query("select record_mobile_payment($1,$2,$3,$4,$5,$6,$7,$8)", [
        order,
        intent,
        event,
        status,
        amount,
        "usd",
        false,
        status === "pending",
      ]);
    await assert.rejects(record("bad", "paid", "pi_other"), /payment_mismatch/);
    await assert.rejects(
      record("bad", "paid", "pi_test", 500),
      /payment_mismatch/,
    );
    await record("evt_success");
    await record("evt_success");
    await record("evt_delayed", "pending");
    assert.equal(
      (await db.query("select status from checkout_orders")).rows[0].status,
      "paid",
    );
    const units = (await db.query("select state from esim_fulfillments")).rows;
    assert.equal(units.length, 2);
    assert.ok(units.every((unit) => unit.state === "test_skipped"));
  } finally {
    await db.close();
  }
});
