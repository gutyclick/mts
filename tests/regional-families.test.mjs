import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  canonicalRegion,
  collapseRegionalDestinations,
  coverageChanges,
  matchingCoveragePlan,
} from "../src/lib/regional-families.ts";
import { approvedDestinations } from "../src/lib/catalog-publication.ts";
import { applyApprovedCatalog } from "../src/lib/approved-catalog.ts";
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const all = approvedDestinations(read("src/data/destinations.json"));
const details = read("src/data/plan-details.json");
const plans = applyApprovedCatalog(
  Object.values(read("src/data/plans.json"))
    .flat()
    .map((p) => ({ ...p, details: details[p.id] })),
);
test("one discovery destination per regional family, without changing underlying identities", () => {
  const before = structuredClone(all),
    discovery = collapseRegionalDestinations(all);
  assert.equal(
    discovery.filter((d) => ["EU-33", "EU-30", "EU-43"].includes(d.code))
      .length,
    1,
  );
  const europe = discovery.find((d) => d.code === "EU-33");
  assert.equal(europe.name.es, "Región Europa");
  assert.equal(
    discovery.filter((d) => ["SA-18", "SA-6"].includes(d.code)).length,
    1,
  );
  assert.equal(
    discovery.filter((d) => ["NA-3", "USCA-2"].includes(d.code)).length,
    1,
  );
  assert.equal(
    discovery.find((d) => d.code === "USCA-2")?.name.es,
    "Región Norteamérica",
  );
  assert.equal(discovery.filter((d) => d.type === "country").length, 197);
  assert.equal(
    canonicalRegion(
      all.find((d) => d.code === "EU-30"),
      all,
    ).slug,
    europe.slug,
  );
  assert.ok(europe.aliases.some((a) => a.includes("Marruecos")));
  assert.deepEqual(all, before);
});
test("upgrades resolve exact published SKUs with the same GB, days and connectivity", () => {
  const base = plans.find((p) => p.id === "EU-33_10_30");
  const plus = matchingCoveragePlan(
    plans.filter((p) => p.coverageCode === "EU-30"),
    base,
  );
  assert.equal(plus.id, "EU-30_10_30");
  assert.equal(plus.retailPriceCents - base.retailPriceCents, 1000);
  const extended = matchingCoveragePlan(
    plans.filter((p) => p.coverageCode === "EU-43"),
    base,
  );
  assert.equal(extended.id, "EU-43_10_30");
  assert.equal(extended.retailPriceCents - base.retailPriceCents, 1500);
  assert.equal(matchingCoveragePlan([plus], { ...base, days: 7 }), undefined);
  assert.equal(
    matchingCoveragePlan([plus], { ...base, dataGb: 50 }),
    undefined,
  );
  assert.equal(
    matchingCoveragePlan([{ ...plus, id: "EU-30_10_30_usip" }], base),
    undefined,
  );
});
test("coverage differences disclose removed Gibraltar and exact added countries", () => {
  const base = plans.find((p) => p.id === "EU-33_10_30"),
    plus = plans.find((p) => p.id === "EU-30_10_30"),
    extended = plans.find((p) => p.id === "EU-43_10_30");
  assert.deepEqual(coverageChanges(base, plus), {
    added: ["UA", "TR"],
    removed: ["GI"],
  });
  assert.ok(coverageChanges(base, extended).added.includes("MA"));
  assert.deepEqual(coverageChanges(base, extended).removed, []);
  assert.deepEqual(
    coverageChanges(
      plans.find((p) => p.id === "USCA-2_10_30"),
      plans.find((p) => p.id === "NA-3_10_30"),
    ),
    { added: ["MX"], removed: [] },
  );
  const small = plans.find(
      (p) => p.coverageCode === "SA-6" && p.dataGb === 10 && p.days === 30,
    ),
    wide = plans.find(
      (p) => p.coverageCode === "SA-18" && p.dataGb === 10 && p.days === 30,
    );
  assert.ok(coverageChanges(small, wide).added.length > 0);
});
