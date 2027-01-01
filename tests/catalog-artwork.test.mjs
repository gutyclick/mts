import test from "node:test";
import assert from "node:assert/strict";
import { withDestinationArtwork } from "../src/lib/catalog-artwork.ts";
test("Europe family artwork replaces database images without changing coverage or SKU identity", () => {
  for (const slug of ["europe", "europe-33-areas", "europe-35-areas"]) {
    const original = {
      slug,
      name: { es: "Europa", en: "Europe" },
      code: "EU33",
      type: "region",
      image: "/images/old.jpg",
      artworkKind: "banner",
      aliases: [],
      planCount: 4,
      dataMinGb: 1,
      dataMaxGb: 20,
    };
    const result = withDestinationArtwork(original);
    assert.equal(result.image, "/images/destinations/europa.png");
    assert.equal(result.code, "EU33");
    assert.equal(result.slug, slug);
    assert.equal(original.image, "/images/old.jpg");
  }
});
