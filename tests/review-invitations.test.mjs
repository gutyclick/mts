import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  optoutToken,
  processReview,
  reviewEmail,
  trustpilotUrl,
  validOptout,
} from "../src/lib/reviews/model.ts";

const secret = "s".repeat(40),
  reviewUrl = "https://www.trustpilot.com/evaluate/mytripsim.com";
test("review links only lead to Trustpilot and opt-out tokens are bound to one order", () => {
  assert.equal(trustpilotUrl(reviewUrl), reviewUrl);
  for (const url of [
    undefined,
    "",
    "http://www.trustpilot.com/evaluate/x",
    "https://trustpilot.com.evil.test/evaluate/x",
    "https://evil.test/evaluate/x",
    "https://www.trustpilot.com/review/x",
  ])
    assert.equal(trustpilotUrl(url), null);
  const order = randomUUID(),
    token = optoutToken(order, secret);
  assert.equal(validOptout(order, token, secret), true);
  assert.equal(validOptout(randomUUID(), token, secret), false);
  assert.equal(validOptout(order, "x", secret), false);
});
test("the email is neutral, has an opt-out and offers no incentive", () => {
  for (const locale of ["es", "en"]) {
    const mail = reviewEmail({
      locale,
      reviewUrl,
      optoutUrl: "https://www.mytripsim.com/x?a=1&b=2",
    });
    assert.ok(
      mail.html.includes(reviewUrl) && mail.html.includes("a=1&amp;b=2"),
    );
    assert.match(mail.text, /Albuquerque/);
    assert.doesNotMatch(
      mail.text,
      /5 estrellas|five stars|descuento|discount|cup[oó]n|SimCoins|gratis|free/i,
    );
  }
});
test("usage decides the wait and sending classifies every result without contacting anyone", async () => {
  const job = {
    orderId: randomUUID(),
    email: "a@example.com",
    locale: "es",
    state: "waiting",
    lease: randomUUID(),
    esims: ["e1"],
  };
  const options = {
    apiKey: "re_x",
    reviewUrl,
    secret,
    usedBytes: async () => 0,
    send: async () => {
      throw Error("must not send");
    },
  };
  assert.equal((await processReview(job, options)).outcome, "unused");
  assert.equal(
    (await processReview(job, { ...options, usedBytes: async () => 5 }))
      .outcome,
    "used",
  );
  assert.equal(
    (
      await processReview(job, {
        ...options,
        usedBytes: async () => {
          throw Error();
        },
      })
    ).outcome,
    "retry",
  );
  const due = { ...job, state: "due" };
  const sent = await processReview(due, {
    ...options,
    send: async (_, init) => {
      const body = JSON.parse(init.body);
      assert.deepEqual(body.to, ["a@example.com"]);
      assert.equal(
        init.headers["Idempotency-Key"],
        `mts-review-v1-${job.orderId}`,
      );
      assert.equal(
        body.headers["List-Unsubscribe-Post"],
        "List-Unsubscribe=One-Click",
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
        await processReview(due, {
          ...options,
          send: async () => new Response("{}", { status }),
        })
      ).outcome,
      outcome,
    );
});
test("queue waits for use plus three days, invites each customer once and honors opt-out", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create table checkout_orders(id uuid primary key,status text,livemode boolean,billing_email text,locale text,paid_at timestamptz);create table esim_fulfillments(id uuid primary key default gen_random_uuid(),order_id uuid,state text,qa_authorized boolean default false,provider_esim_id text);",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261231000200_review_invitations.sql",
        "utf8",
      ),
    );
    const add = async (
      email,
      { live = true, state = "sent", qa = false, paid = "now()" } = {},
    ) => {
      const id = randomUUID();
      await db.query(
        `insert into checkout_orders values($1,'paid',$2,$3,'es',${paid})`,
        [id, live, email],
      );
      await db.query(
        "insert into esim_fulfillments(order_id,state,qa_authorized,provider_esim_id)values($1,$2,$3,'esim')",
        [id, state, qa],
      );
      return id;
    };
    const one = async (sql, args = []) =>
      Object.values((await db.query(sql, args)).rows[0])[0];
    const first = await add("Buyer@Example.com");
    assert.equal(
      await one("select review_enqueue()"),
      0,
      "disabled by default",
    );
    assert.deepEqual(await one("select review_claim()"), []);
    await db.exec(
      "update review_settings set enabled=true,enabled_at=now()-interval '1 hour'",
    );
    await add("buyer@example.com ");
    await add("test@example.com", { live: false });
    await add("qa@example.com", { qa: true });
    await add("pending@example.com", { state: "queued" });
    await add("before@example.com", { paid: "now()-interval '2 days'" });
    assert.equal(await one("select review_enqueue()"), 1);
    assert.equal(await one("select review_enqueue()"), 0);
    const ready = () =>
      db.exec(
        "update review_invitations set next_attempt_at=now()-interval '1 second'",
      );
    let [job] = await one("select review_claim()");
    assert.equal(job.email, "buyer@example.com");
    assert.equal(job.state, "waiting");
    assert.deepEqual(job.esims, ["esim"]);
    assert.deepEqual(await one("select review_claim()"), [], "leased once");
    const finish = (outcome, lease = job.lease) =>
      one("select review_finish($1,$2,$3,'mail')", [
        job.orderId,
        lease,
        outcome,
      ]);
    assert.equal(await finish("sent"), false, "cannot send before use");
    assert.equal(await finish("used", randomUUID()), false);
    assert.equal(await finish("unused"), true);
    await ready();
    [job] = await one("select review_claim()");
    assert.equal(await finish("used"), true);
    assert.equal(
      await one(
        "select next_attempt_at between now()+interval '71 hours' and now()+interval '73 hours' from review_invitations",
      ),
      true,
    );
    assert.deepEqual(
      await one("select review_claim()"),
      [],
      "waits three days",
    );
    await ready();
    [job] = await one("select review_claim()");
    assert.equal(job.state, "due");
    assert.equal(await finish("sent"), true);
    await ready();
    assert.deepEqual(await one("select review_claim()"), []);
    await add("buyer@example.com");
    assert.equal(
      await one("select review_enqueue()"),
      0,
      "one invitation per customer",
    );
    const other = await add("other@example.com");
    await one("select review_enqueue()");
    assert.equal(await one("select review_optout($1)", [other]), true);
    assert.deepEqual(await one("select review_claim()"), []);
    assert.equal(
      await one("select state from review_invitations where order_id=$1", [
        other,
      ]),
      "skipped",
    );
    await add("other@example.com");
    assert.equal(await one("select review_enqueue()"), 0);
    assert.equal(await one("select review_optout($1)", [randomUUID()]), false);
    assert.ok(first);
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from review_invitations"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select review_optout($1)", [other]),
      /permission denied/,
    );
    await db.exec("reset role");
  } finally {
    await db.close();
  }
});
