import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import {
  metaCapiEventSchema,
  metaCustomerData,
  metaRequestBlocked,
  deliverMetaEvent,
} from "../src/lib/analytics/meta-capi-model.ts";

test("CAPI validates public events, excludes private URLs, PII and client purchases", () => {
  const event = {
    name: "ViewContent",
    event_id: randomUUID(),
    path: "/es/esim/japan",
    data: {
      content_ids: ["JP_10_30"],
      num_items: 1,
      value: 15,
      currency: "USD",
    },
  };
  assert.equal(metaCapiEventSchema.safeParse(event).success, true);
  for (const patch of [
    { name: "Purchase" },
    { path: "/es/checkout/result?order=private" },
    { path: "/es/esim/access" },
    { path: "/es/esim/japan?email=private" },
    { event_id: "bad" },
    { email: "private" },
    { data: { ...event.data, email: "private" } },
    { data: { ...event.data, currency: "EUR" } },
    { data: { ...event.data, value: -1 } },
  ])
    assert.equal(
      metaCapiEventSchema.safeParse({ ...event, ...patch }).success,
      false,
    );
  assert.equal(
    metaCapiEventSchema.safeParse({
      ...event,
      name: "InitiateCheckout",
      path: "/meta-pixel/events",
    }).success,
    true,
  );
  const headers = new Headers({
    "user-agent": "Browser",
    "x-forwarded-for": "1.2.3.4",
    "x-vercel-forwarded-for": "8.8.8.8",
  });
  const user = metaCustomerData(headers, {
    get: (k) => ({
      value: k === "_fbp" ? "fb.1.1794000000000.123" : "injected@example.com",
    }),
  });
  assert.deepEqual(user, {
    client_user_agent: "Browser",
    client_ip_address: "8.8.8.8",
    fbp: "fb.1.1794000000000.123",
  });
  for (const h of [
    { dnt: "1" },
    { "sec-gpc": "1" },
    { "user-agent": "HeadlessChrome/1" },
  ])
    assert.equal(metaRequestBlocked(new Headers(h)), true);
});
test("CAPI uses private transport, confirms acceptance and classifies safe retries", async () => {
  const event = {
    event_name: "Purchase",
    event_id: "a".repeat(64),
    event_time: 1794000000,
    event_source_url: "https://www.mytripsim.com/meta-pixel/events",
    action_source: "website",
    user_data: { client_user_agent: "Browser" },
    custom_data: { value: 15, currency: "USD" },
  };
  const token = "private-token";
  const result = await deliverMetaEvent(
    event,
    token,
    "TEST123",
    async (url, init) => {
      assert.equal(url.includes(token), false);
      const body = JSON.parse(init.body);
      assert.equal(body.access_token, token);
      assert.equal(body.test_event_code, "TEST123");
      assert.deepEqual(body.data, [event]);
      return Response.json({ events_received: 1 });
    },
  );
  assert.equal(result.outcome, "sent");
  for (const [status, body, outcome] of [
    [429, {}, "retry"],
    [500, {}, "retry"],
    [400, { error: { code: 190, message: token } }, "dead"],
    [200, { events_received: 0 }, "dead"],
    [400, { error: { code: 2, is_transient: true } }, "retry"],
  ]) {
    const r = await deliverMetaEvent(event, token, undefined, async () =>
      Response.json(body, { status }),
    );
    assert.equal(r.outcome, outcome);
    assert.equal(JSON.stringify(r).includes(token), false);
  }
  assert.equal(
    (
      await deliverMetaEvent(event, token, undefined, async () => {
        throw Error(token);
      })
    ).outcome,
    "retry",
  );
});
test("private durable queue leases once, retains IDs across retries, verifies paid orders and removes withdrawn data", async () => {
  const db = new PGlite(),
    hash = "a".repeat(64),
    id = randomUUID(),
    order = randomUUID(),
    testOrder = randomUUID();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls; create table checkout_orders(id uuid primary key,status text,livemode boolean,created_at timestamptz default now(),paid_at timestamptz,amount_total integer,currency text,payment_total integer,payment_currency text);",
    );
    await db.exec(
      readFileSync("supabase/migrations/20261110000100_meta_capi.sql", "utf8"),
    );
    const rpc = async (sql, args = []) => (await db.query(sql, args)).rows[0];
    assert.equal(
      (
        await rpc("select meta_capi_consent($1,now()+interval '181 days') ok", [
          hash,
        ])
      ).ok,
      false,
    );
    assert.equal(
      (
        await rpc("select meta_capi_consent($1,now()+interval '1 day') ok", [
          hash,
        ])
      ).ok,
      true,
    );
    const payload = {
      event_name: "ViewContent",
      event_id: id,
      event_time: Math.floor(Date.now() / 1000),
      user_data: { client_user_agent: "Browser" },
      custom_data: { value: 15, currency: "USD" },
    };
    const enqueue = () =>
      rpc("select meta_capi_enqueue($1,$2,'ViewContent',$3) ok", [
        hash,
        id,
        JSON.stringify(payload),
      ]);
    await enqueue();
    await enqueue();
    assert.equal(
      (await rpc("select count(*)::int n from meta_capi_events")).n,
      1,
    );
    const first = (await db.query("select * from meta_capi_claim()")).rows;
    assert.equal(first.length, 1);
    assert.equal(
      (await db.query("select * from meta_capi_claim()")).rows.length,
      0,
    );
    await rpc("select meta_capi_finish($1,$2,'retry','transport')", [
      id,
      first[0].lease_token,
    ]);
    await db.exec(
      "update meta_capi_events set next_attempt=now()-interval '1 second'",
    );
    const retry = (await db.query("select * from meta_capi_claim()")).rows[0];
    assert.equal(retry.event_id, id);
    assert.deepEqual(retry.payload, payload);
    assert.equal(retry.attempts, 2);
    assert.equal(
      (
        await rpc("select meta_capi_finish($1,$2,'sent') ok", [
          id,
          first[0].lease_token,
        ])
      ).ok,
      false,
    );
    await rpc("select meta_capi_finish($1,$2,'sent')", [id, retry.lease_token]);
    assert.equal(
      (await rpc("select payload from meta_capi_events")).payload,
      null,
    );
    await db.query(
      "insert into checkout_orders(id,status,livemode,amount_total,currency)values($1,'pending',true,1500,'usd'),($2,'pending',false,1500,'usd')",
      [order, testOrder],
    );
    assert.equal(
      (await rpc("select meta_capi_attach($1,$2,'{}') ok", [hash, testOrder]))
        .ok,
      false,
    );
    assert.equal(
      (
        await rpc(
          'select meta_capi_attach($1,$2,\'{"client_user_agent":"Browser"}\') ok',
          [hash, order],
        )
      ).ok,
      true,
    );
    const purchaseId = "b".repeat(64),
      purchase = { ...payload, event_name: "Purchase", event_id: purchaseId };
    const purchaseEnqueue = () =>
      rpc("select meta_capi_enqueue($1,$2,'Purchase',$3,$4) ok", [
        hash,
        purchaseId,
        JSON.stringify(purchase),
        order,
      ]);
    assert.equal((await purchaseEnqueue()).ok, false);
    await db.query(
      "update checkout_orders set status='paid',paid_at=now(),payment_total=1800,payment_currency='eur' where id=$1",
      [order],
    );
    const due = (await rpc("select meta_capi_paid_orders() data")).data;
    assert.equal(due.length, 1);
    assert.equal(due[0].purchase_order.payment_total, 1800);
    assert.equal((await purchaseEnqueue()).ok, true);
    await rpc("select meta_capi_consent($1,null)", [hash]);
    assert.equal(
      (await rpc("select count(*)::int n from meta_capi_orders")).n,
      0,
    );
    assert.equal(
      (
        await rpc(
          "select count(*)::int n from meta_capi_events where payload is not null",
        )
      ).n,
      0,
    );
    assert.equal(
      (await db.query("select * from meta_capi_claim()")).rows.length,
      0,
    );
    assert.equal((await enqueue()).ok, false);
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from meta_capi_events"));
    await db.exec("reset role");
  } finally {
    await db.close();
  }
});
