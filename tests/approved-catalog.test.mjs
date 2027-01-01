import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { offerState } from "../src/lib/offer-calendar.ts";
import {
  applyApprovedCatalog,
  approvedDestinations,
} from "../src/lib/approved-catalog.ts";
import { selectDefaultPlan } from "../src/lib/plan-selection.ts";
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const plans = Object.values(read("src/data/plans.json")).flat();
const manifest = read("src/data/approved-catalog.json").plans;
test("annual offers include final Panama day and cross-year January without resetting", () => {
  for (const [day, expected] of [
    ["2026-11-15T04:59:59Z", false],
    ["2026-11-15T05:00:00Z", true],
    ["2027-01-16T04:59:59Z", true],
    ["2027-01-16T05:00:00Z", false],
    ["2027-11-15T05:00:00Z", true],
  ])
    assert.equal(offerState("A", new Date(day)).active, expected, day);
  assert.equal(
    offerState("A", new Date("2027-01-01T12:00:00Z")).endsAt,
    "2027-01-16T05:00:00.000Z",
  );
  assert.deepEqual(offerState("Ancla"), { active: true, endsAt: null });
  assert.equal(
    offerState("A", new Date(), { A: { enabled: false, always: true } }).active,
    false,
  );
  assert.equal(offerState("unknown").active, false);
});
test("Europe anchor uses approved prices, hides withdrawn families, and no invented Philippines SKU", () => {
  const publicPlans = applyApprovedCatalog(
    plans,
    new Date("2026-11-08T12:00:00Z"),
  );
  const europe = publicPlans.find((p) => p.id === "EU-33_10_30");
  assert.equal(europe.retailPriceCents, 1500);
  assert.equal(europe.regularPriceCents, 2000);
  assert.equal(europe.offerEndsAt, null);
  assert.ok(europe.recommended);
  assert.equal(
    publicPlans.find((p) => p.id === "EU-30_10_30").retailPriceCents,
    2500,
  );
  assert.equal(
    publicPlans.find((p) => p.id === "EU-43_10_30").retailPriceCents,
    3000,
  );
  assert.equal(
    publicPlans.some((p) =>
      ["EU-35", "EU-31", "EU-42"].includes(p.coverageCode),
    ),
    false,
  );
  assert.equal(
    publicPlans.some((p) => p.id === "PH_50_30"),
    false,
  );
  for (const p of publicPlans) {
    assert.ok([1, 3, 5, 10, 20, 50].includes(p.dataGb));
    assert.equal(p.retailPriceCents % 100, 0);
    assert.ok(manifest[p.id].visible);
  }
});
test("outside the seasonal window prices revert without a sale badge", () => {
  const id = Object.keys(manifest).find(
    (id) =>
      manifest[id].visible &&
      manifest[id].offerGroup === "A" &&
      manifest[id].salePriceCents,
  );
  const plan = plans.find((p) => p.id === id);
  const active = applyApprovedCatalog(
    [plan],
    new Date("2026-12-01T12:00:00Z"),
  )[0];
  const inactive = applyApprovedCatalog(
    [plan],
    new Date("2027-02-01T12:00:00Z"),
  )[0];
  assert.equal(active.retailPriceCents, manifest[id].salePriceCents);
  assert.ok(active.offerEndsAt);
  assert.equal(inactive.retailPriceCents, manifest[id].regularPriceCents);
  assert.equal(inactive.onSale, false);
  assert.equal(inactive.offerEndsAt, null);
});
test("discovery excludes all unpublished codes and keeps three distinct Europe identities", () => {
  const ds = approvedDestinations(read("src/data/destinations.json"));
  assert.ok(ds.every((d) => d.dataMinGb >= 1 && d.dataMaxGb <= 50));
  assert.equal(
    ds.filter((d) => ["EU-33", "EU-30", "EU-43"].includes(d.code)).length,
    3,
  );
  assert.ok(!ds.some((d) => ["EU-35", "EU-31", "EU-42"].includes(d.code)));
  assert.ok(
    ds.every((d) =>
      Object.values(manifest).some((p) => p.visible && p.code === d.code),
    ),
  );
});
test("recommended 10GB is selected by default and explicit links still select more-options plans", () => {
  const details = read("src/data/plan-details.json");
  const europe = applyApprovedCatalog(
    plans
      .filter((p) => p.coverageCode === "EU-33")
      .map((p) => ({ ...p, details: details[p.id] })),
  );
  assert.equal(selectDefaultPlan(europe).id, "EU-33_10_30");
  assert.ok(europe.find((p) => p.dataGb === 1).moreOptions);
  const small = europe.find((p) => p.dataGb === 1);
  assert.equal(selectDefaultPlan(europe, small.id).id, small.id);
});
test("the public projection never contains supplier economics or B2B price fields", () => {
  const raw = fs.readFileSync("src/data/approved-catalog.json", "utf8");
  assert.doesNotMatch(
    raw,
    /provider_cost|b2b_price|aliada_cents|premium_cents|wholesale/,
  );
});
test("the five main European countries never cost more than the Europe plan", () => {
  const price = (id) => {
    const p = manifest[id];
    return p.offerGroup === "Ancla" ? p.salePriceCents : p.regularPriceCents;
  };
  for (const code of ["ES", "FR", "IT", "DE", "GB"])
    for (const size of ["1_7", "3_30", "5_30", "10_30", "20_30"])
      assert.ok(
        price(`${code}_${size}`) <= price(`EU-33_${size}`),
        code + size,
      );
});
