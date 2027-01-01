import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  destinationRedirect,
  internalSlug,
  localizedSlug,
} from "../src/lib/destination-slugs.ts";
import {
  destinationListSchema,
  destinationProductSchema,
} from "../src/lib/destination-schema.ts";
import {
  applyApprovedCatalog,
  approvedPlans,
} from "../src/lib/approved-catalog.ts";
import { equivalentPath, pathFor } from "../src/lib/i18n.ts";
import { guideKeys, guidePath } from "../src/lib/guide-routes.ts";
import { guideForDestination, guides } from "../src/lib/guide-content.ts";
import { destinationFromPath } from "../src/lib/analytics/model.ts";
import { catalogDestinations } from "../src/lib/catalog.ts";

test("every published destination has one reversible address per language", () => {
  const seen = new Set();
  for (const { slug } of catalogDestinations) {
    const es = localizedSlug("es", slug);
    assert.match(es, /^[a-z0-9-]+$/);
    assert.notEqual(es, "access");
    assert.equal(seen.has(es), false, es);
    seen.add(es);
    assert.equal(internalSlug(es), slug);
    assert.equal(localizedSlug("en", es), slug);
    for (const locale of ["es", "en"])
      assert.equal(
        destinationRedirect(pathFor(locale, undefined, slug)),
        null,
        "canonical addresses never redirect",
      );
  }
});
test("addresses in the other language redirect once and private links are untouched", () => {
  assert.equal(destinationRedirect("/es/esim/japan"), "/es/esim/japon");
  assert.equal(destinationRedirect("/en/esim/japon"), "/en/esim/japan");
  assert.equal(
    destinationRedirect("/es/esim/europa-30-zonas"),
    "/es/esim/europa",
  );
  assert.equal(
    destinationRedirect("/en/esim/south-america"),
    "/en/esim/south-america-6-areas",
  );
  assert.equal(destinationRedirect("/es/esim/europe"), "/es/esim/europa");
  assert.equal(
    destinationRedirect("/es/esim/europe-33-areas"),
    "/es/esim/europa",
  );
  assert.equal(
    destinationRedirect("/en/esim/europe"),
    "/en/esim/europe-33-areas",
  );
  for (const path of [
    "/es/esim/access",
    "/es/esim/unknown",
    "/es/destinos",
    "/en/esim/japan",
  ])
    assert.equal(destinationRedirect(path), null);
  assert.equal(equivalentPath("/es/esim/japon", "en"), "/en/esim/japan");
  assert.equal(equivalentPath("/en/esim/japan", "es"), "/es/esim/japon");
  assert.equal(destinationFromPath("/es/esim/japon"), "japan");
});
test("product data matches displayed prices without supplier codes or ratings", () => {
  const destination = {
    slug: "japan",
    name: { es: "Japón", en: "Japan" },
    image: "/images/destinations/japan.webp",
    artworkKind: "banner",
  };
  const plans = [
    {
      id: "JP_1_7_nonhkip",
      name: "Japan 1GB 7Days (nonhkip)",
      dataGb: 1,
      days: 7,
      retailPriceCents: 400,
    },
    {
      id: "JP_10_30_nonhkip",
      name: "Japan 10GB 30Days (nonhkip)",
      dataGb: 10,
      days: 30,
      retailPriceCents: 1500,
      onSale: true,
      offerEndsAt: "2027-01-16T05:00:00.000Z",
    },
    { id: "JP_x", name: "No price", dataGb: 2, days: 7 },
  ];
  const product = destinationProductSchema("es", destination, plans, "Texto");
  assert.equal(product.offers.lowPrice, "4.00");
  assert.equal(product.offers.highPrice, "15.00");
  assert.equal(product.offers.offerCount, 2);
  assert.equal(product.offers.offers[0].priceValidUntil, undefined);
  assert.equal(product.offers.offers[1].priceValidUntil, plans[1].offerEndsAt);
  assert.equal(product.url, "https://www.mytripsim.com/es/esim/japon");
  assert.ok(!JSON.stringify(product).match(/aggregateRating|review/i));
  const names = [
    ...product.offers.offers.map((o) => o.name),
    ...destinationListSchema(
      "es",
      destination,
      plans,
    ).mainEntity.itemListElement.map((i) => i.name),
  ];
  assert.ok(names.every((name) => !/nonhkip/i.test(name)));
  assert.equal(names[0], "eSIM Japón 1 GB · 7 días");
  assert.equal(
    destinationProductSchema("es", destination, [plans[2]], ""),
    null,
  );
});
test("guides exist in both languages, keep their pair and avoid unverifiable claims", () => {
  for (const key of guideKeys) {
    assert.equal(
      equivalentPath(guidePath("es", key), "en"),
      guidePath("en", key),
    );
    assert.equal(guides.es[key].destination, guides.en[key].destination);
    assert.deepEqual(guides.es[key].related, guides.en[key].related);
    for (const slug of [
      guides.es[key].destination,
      ...(guides.es[key].related ?? []),
    ])
      assert.ok(
        !slug || catalogDestinations.some((d) => d.slug === slug),
        slug,
      );
    for (const locale of ["es", "en"]) {
      const guide = guides[locale][key];
      assert.ok(guide.description.length <= 165, guide.description);
      assert.ok(guide.sections.length >= 3);
    }
  }
  assert.equal(equivalentPath("/es/guias", "en"), "/en/guides");
  assert.equal(guideForDestination("europe-33-areas"), "europe");
  assert.equal(guideForDestination("ireland"), "ukIreland");
  assert.equal(guideForDestination("panama"), undefined);
});
test("the proxy keeps campaign parameters on redirects", () => {
  const source = readFileSync("src/proxy.ts", "utf8");
  assert.match(
    source,
    /nextUrl\.clone\(\);\s+target\.pathname = destination;\s+return NextResponse\.redirect\(target, 308\)/,
  );
});
test("internal catalog notes never leave the server", () => {
  const plans = Object.entries(approvedPlans)
    .filter(([, entry]) => entry.visible && entry.notes)
    .map(([id, entry]) => ({
      id,
      name: id,
      allowance: "",
      kind: "fixed",
      dataGb: entry.dataGb,
      days: entry.days,
      coverageCode: entry.code,
    }));
  const published = applyApprovedCatalog(plans);
  assert.ok(published.length > 0);
  for (const plan of published) {
    assert.deepEqual(Object.keys(plan.technical).sort(), [
      "activation",
      "ipExit",
      "networks",
    ]);
    assert.ok(!JSON.stringify(plan).includes(approvedPlans[plan.id].notes));
  }
});
