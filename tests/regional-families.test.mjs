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
// Every stored plan, including withdrawn ones: coverage rules do not depend on being on sale.
const stored = Object.values(read("src/data/plans.json"))
  .flat()
  .map((p) => ({ ...p, details: details[p.id] }));
const plans = applyApprovedCatalog(stored);
const stored10 = (code) => stored.find((p) => p.id === `${code}_10_30`);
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
  assert.equal(discovery.filter((d) => d.type === "country").length, 193);
  assert.equal(
    canonicalRegion(
      all.find((d) => d.code === "NA-3"),
      all,
    ).slug,
    discovery.find((d) => d.code === "USCA-2").slug,
  );
  assert.deepEqual(all, before);
});
test("upgrades resolve exact published SKUs with the same GB, days and connectivity", () => {
  const base = plans.find((p) => p.id === "USCA-2_10_30");
  const plus = matchingCoveragePlan(
    plans.filter((p) => p.coverageCode === "NA-3"),
    base,
  );
  assert.equal(plus.id, "NA-3_10_30");
  assert.equal(plus.retailPriceCents, base.retailPriceCents);
  assert.equal(matchingCoveragePlan([plus], { ...base, days: 7 }), undefined);
  assert.equal(
    matchingCoveragePlan([plus], { ...base, dataGb: 50 }),
    undefined,
  );
  assert.equal(
    matchingCoveragePlan([{ ...plus, id: "NA-3_10_30_usip" }], base),
    undefined,
  );
});
test("coverage differences disclose removed Gibraltar and exact added countries", () => {
  const base = stored10("EU-33"),
    plus = stored10("EU-30"),
    extended = stored10("EU-43");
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
  assert.ok(
    coverageChanges(stored10("SA-6"), stored10("SA-18")).added.length > 0,
  );
});
