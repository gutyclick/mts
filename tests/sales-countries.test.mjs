import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { requestCountry } from "../src/lib/analytics/country.ts";

test("only a plausible country code is accepted", () => {
  const read = (value) =>
    requestCountry(new Headers(value ? { "x-vercel-ip-country": value } : {}));
  assert.equal(read("PA"), "PA");
  assert.equal(read("pa"), "PA");
  for (const value of [undefined, "XX", "T1", "PAN", "8.8.8.8"])
    assert.equal(read(value), null);
});
test("country report counts live paid orders once, keeps unknowns and stays private", async () => {
  const db = new PGlite(),
    actor = randomUUID();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create table admin_memberships(user_id uuid primary key);create table checkout_orders(id uuid primary key,status text,livemode boolean,amount_total integer,created_at timestamptz default now(),paid_at timestamptz default now());create table analytics_cohorts(hash text primary key,created_at timestamptz default now());",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261231000100_sales_countries.sql",
        "utf8",
      ),
    );
    await db.query("insert into admin_memberships values($1)", [actor]);
    const add = async (country, status, live, amount, age = 0) => {
      const id = randomUUID();
      await db.query(
        "insert into checkout_orders values($1,$2,$3,$4,now(),now()-make_interval(days=>$5))",
        [id, status, live, amount, age],
      );
      if (country)
        await db.query(
          "insert into checkout_order_countries(order_id,country)values($1,$2)",
          [id, country],
        );
    };
    await add("PA", "paid", true, 1700);
    await add("PA", "paid", true, 300);
    await add("US", "paid", true, 900);
    await add(null, "paid", true, 500);
    await add("CO", "pending", true, 999);
    await add("CO", "paid", false, 999);
    await add("CO", "paid", true, 999, 40);
    await db.exec(
      "insert into analytics_cohorts(hash,country)values('a','PA'),('b','ES'),('c',null)",
    );
    const { rows } = await db.query(
      "select admin_country_analytics($1,30) as r",
      [actor],
    );
    assert.deepEqual(rows[0].r, [
      { country: "PA", orders: 2, grossCents: 2000, sessions: 1 },
      { country: null, orders: 1, grossCents: 500, sessions: 1 },
      { country: "US", orders: 1, grossCents: 900, sessions: 0 },
      { country: "ES", orders: 0, grossCents: 0, sessions: 1 },
    ]);
    await assert.rejects(
      db.query("select admin_country_analytics($1,30)", [randomUUID()]),
      /admin_required/,
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await assert.rejects(
        db.query("select * from checkout_order_countries"),
        /permission denied/,
      );
      await assert.rejects(
        db.query("select admin_country_analytics($1,30)", [actor]),
        /permission denied/,
      );
      await db.exec("reset role");
    }
  } finally {
    await db.close();
  }
});
