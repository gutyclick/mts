import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  cartReminderRequest,
  recoveryEmail,
  recoveryToken,
  sendRecovery,
  validRecoveryToken,
} from "../src/lib/cart-recovery/model.ts";

const secret = "s".repeat(40);
const lines = [{ destination: "japan", planId: "JP_1_7", quantity: 1 }];
test("a reminder needs its own explicit permission and a valid cart", () => {
  const body = {
    action: "save",
    consent: "cart-reminder-v1",
    email: "a@example.com",
    locale: "es",
    lines,
  };
  assert.ok(cartReminderRequest.safeParse(body).success);
  for (const change of [
    { consent: undefined },
    { consent: "mytripsim-news-v1" },
    { email: "x" },
    { lines: [] },
    { price: 1 },
  ])
    assert.equal(
      cartReminderRequest.safeParse({ ...body, ...change }).success,
      false,
    );
});
test("restore and opt-out links cannot be swapped or reused for another cart", () => {
  const id = randomUUID(),
    token = recoveryToken(id, "restore", secret);
  assert.equal(validRecoveryToken(id, "restore", token, secret), true);
  assert.equal(validRecoveryToken(id, "optout", token, secret), false);
  assert.equal(
    validRecoveryToken(randomUUID(), "restore", token, secret),
    false,
  );
  assert.equal(validRecoveryToken(id, "restore", "bad", secret), false);
});
test("the email carries a private link, one-click opt-out and classified results", async () => {
  const job = {
    id: randomUUID(),
    email: "a@example.com",
    locale: "es",
    lease: randomUUID(),
  };
  const options = { apiKey: "re_x", secret, checkoutPath: "/es/compra" };
  const sent = await sendRecovery(job, {
    ...options,
    send: async (_, init) => {
      const mail = JSON.parse(init.body);
      assert.equal(init.headers["Idempotency-Key"], `mts-cart-v1-${job.id}`);
      assert.equal(
        mail.headers["List-Unsubscribe-Post"],
        "List-Unsubscribe=One-Click",
      );
      assert.match(
        mail.text,
        /\/es\/compra#cart=[0-9a-f-]{36}\.[0-9a-f]{64}\n/,
      );
      return Response.json({ id: "mail" });
    },
  });
  assert.deepEqual(sent, { outcome: "sent", emailId: "mail" });
  for (const [status, outcome] of [
    [429, "retry"],
    [500, "retry"],
    [422, "review"],
  ])
    assert.equal(
      (
        await sendRecovery(job, {
          ...options,
          send: async () => new Response("{}", { status }),
        })
      ).outcome,
      outcome,
    );
  for (const locale of ["es", "en"])
    assert.match(
      recoveryEmail({
        locale,
        cartUrl: "https://x.test",
        optoutUrl: "https://x.test/?a=1&b=2",
      }).html,
      /a=1&amp;b=2/,
    );
});
test("queue never reminds buyers who paid, are paying, withdrew, opted out or were reminded", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create table admin_memberships(user_id uuid primary key);create table operational_email_events(id text primary key,email_id uuid,kind text);create table checkout_orders(id uuid primary key default gen_random_uuid(),status text,livemode boolean default true,payment_in_progress boolean default false,billing_email text,browser_hash text,amount_total integer default 900,paid_at timestamptz);",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261231000300_cart_recovery.sql",
        "utf8",
      ),
    );
    const one = async (sql, args = []) =>
      Object.values((await db.query(sql, args)).rows[0])[0];
    const hex = (n) => n.toString(16).padStart(64, "0");
    const save = (n, email, ip = hex(900 + n)) =>
      one("select cart_recovery_save($1,$2,$3,'es',$4,'cart-reminder-v1')", [
        hex(n),
        ip,
        email,
        JSON.stringify(lines),
      ]);
    const due = () =>
      db.exec(
        "update cart_recoveries set next_attempt_at=now()-interval '1 second' where state='waiting'",
      );
    const claim = () => one("select cart_recovery_claim(10)");
    assert.equal(
      await save(1, "a@example.com"),
      false,
      "stores nothing while disabled",
    );
    assert.equal(await one("select count(*)::int from cart_recoveries"), 0);
    await db.exec("update cart_recovery_settings set enabled=true");
    assert.equal(await save(1, " A@Example.com "), true);
    await save(1, "a@example.com");
    assert.equal(
      await one("select count(*)::int from cart_recoveries"),
      1,
      "one cart per browser",
    );
    assert.deepEqual(await claim(), [], "waits an hour");
    await save(2, "paid@example.com");
    await save(3, "paying@example.com");
    await save(4, "other@example.com");
    await save(5, "withdrawn@example.com");
    await save(6, "a@example.com");
    await db.query(
      "insert into checkout_orders(status,billing_email,browser_hash,paid_at)values('paid','Paid@example.com','x',now()),('paid','different@example.com',$1,now())",
      [hex(4)],
    );
    await db.exec(
      "insert into checkout_orders(status,billing_email,browser_hash,payment_in_progress)values('pending','paying@example.com','x',true)",
    );
    await one("select cart_recovery_cancel($1)", [hex(5)]);
    assert.equal(
      await one(
        "select count(*)::int from cart_recoveries where email like 'withdrawn%'",
      ),
      0,
    );
    await due();
    const jobs = await claim();
    assert.deepEqual(
      jobs.map((j) => j.email),
      ["a@example.com"],
      "one message per person",
    );
    assert.deepEqual(await claim(), [], "leased once");
    const [job] = jobs;
    assert.equal(
      await one("select cart_recovery_finish($1,$2,'sent','m')", [
        job.id,
        randomUUID(),
      ]),
      false,
    );
    assert.equal(
      await one("select cart_recovery_restore($1)", [job.id]),
      null,
      "only sent links restore",
    );
    assert.equal(
      await one("select cart_recovery_finish($1,$2,'sent','m')", [
        job.id,
        job.lease,
      ]),
      true,
    );
    assert.deepEqual(
      await one("select cart_recovery_restore($1)", [job.id]),
      lines,
    );
    await save(7, "a@example.com");
    await due();
    assert.deepEqual(await claim(), [], "at most one a week");
    const actor = randomUUID();
    await db.query("insert into admin_memberships values($1)", [actor]);
    await db.exec(
      "insert into checkout_orders(status,billing_email,browser_hash,paid_at)values('paid','a@example.com','x',now()+interval '1 minute')",
    );
    assert.deepEqual(await one("select admin_cart_recovery($1,30)", [actor]), {
      enabled: true,
      saved: 6,
      sent: 1,
      opened: 1,
      recovered: 1,
      recoveredCents: 900,
    });
    await db.exec(
      "update cart_recoveries set sent_at=now()-interval '8 days' where state='sent'",
    );
    assert.equal(
      await one("select cart_recovery_restore($1)", [job.id]),
      null,
      "expires",
    );
    assert.equal(await one("select cart_recovery_optout($1)", [job.id]), true);
    await save(8, "a@example.com");
    assert.equal(
      await one(
        "select count(*)::int from cart_recoveries where browser_hash=$1",
        [hex(8)],
      ),
      0,
    );
    for (let n = 20; n < 25; n++)
      assert.equal(await save(n, `n${n}@example.com`, "f".repeat(64)), true);
    assert.equal(
      await save(25, "n25@example.com", "f".repeat(64)),
      false,
      "limits one network",
    );
    await db.exec(
      "update cart_recoveries set created_at=now()-interval '31 days'",
    );
    await claim();
    assert.equal(
      await one("select count(*)::int from cart_recoveries"),
      0,
      "purged after 30 days",
    );
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from cart_recoveries"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select cart_recovery_cancel('x')"),
      /permission denied/,
    );
    await db.exec("reset role");
  } finally {
    await db.close();
  }
});
test("the reminder is saved where the checkout browser cookie is sent", () => {
  const path = readFileSync(
    "src/app/api/checkout/config/route.ts",
    "utf8",
  ).match(/path: "([^"]+)"/)[1];
  const client = readFileSync(
    "src/components/commerce/cart-reminder.tsx",
    "utf8",
  );
  const calls = [...client.matchAll(/"(\/api\/[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(calls)].sort(), [
    "/api/cart-recovery/restore",
    "/api/checkout/reminder",
  ]);
  assert.ok("/api/checkout/reminder".startsWith(`${path}/`));
  assert.ok(
    readFileSync("src/app/api/checkout/reminder/route.ts", "utf8").includes(
      "browserCookie",
    ),
  );
});
