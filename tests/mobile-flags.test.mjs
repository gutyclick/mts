import test from "node:test";
import assert from "node:assert/strict";
import { countryFlagXml } from "../apps/mobile/src/country-flag.ts";
test("country flags resolve stable destinations and legacy names without assigning country flags to regions", () => {
  const panama = countryFlagXml("panama");
  assert.match(panama, /^<svg/);
  assert.equal(
    countryFlagXml(undefined, { es: "Panamá", en: "Panama" }),
    panama,
  );
  assert.notEqual(countryFlagXml("united-states"), panama);
  assert.equal(
    countryFlagXml("europe-33-areas", { es: "Francia", en: "France" }),
    null,
  );
  assert.equal(countryFlagXml("unknown"), null);
  assert.equal(countryFlagXml(), null);
});
