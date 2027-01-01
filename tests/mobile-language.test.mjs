import test from "node:test";
import assert from "node:assert/strict";
import {
  parseLanguagePreference,
  resolveLanguage,
  getLanguage,
  setRuntimeLanguage,
} from "../apps/mobile/src/locale-core.ts";
import { translate } from "../apps/mobile/src/translations.ts";
test("language follows the system by default, supports overrides and safely falls back", () => {
  assert.equal(parseLanguagePreference(null), "system");
  assert.equal(parseLanguagePreference("corrupt"), "system");
  assert.equal(parseLanguagePreference("es"), "es");
  assert.equal(resolveLanguage("system", "es-PA"), "es");
  assert.equal(resolveLanguage("system", "es_ES"), "es");
  assert.equal(resolveLanguage("system", "en-US"), "en");
  assert.equal(resolveLanguage("system", "fr-FR"), "en");
  assert.equal(resolveLanguage("es", "en-US"), "es");
  assert.equal(resolveLanguage("en", "es-PA"), "en");
  setRuntimeLanguage("en");
  assert.equal(getLanguage(), "en");
  setRuntimeLanguage("es");
});
test("copy and interpolated plans are localized without changing numbers, currency or unknown content", () => {
  assert.equal(translate("Mis eSIM", "en"), "My eSIMs");
  assert.equal(translate("7 días", "en"), "7 days");
  assert.equal(
    translate("30 días con 20 GB de datos", "en"),
    "30 days with 20 GB of data",
  );
  assert.equal(translate("Carrito, 2 planes", "en"), "Cart, 2 plans");
  assert.equal(translate("Pagar $19.00", "en"), "Pay $19.00");
  assert.equal(
    translate(" · Actualizado 11/8/2026", "en"),
    " · Updated 11/8/2026",
  );
  assert.equal(translate("Username 123", "en"), "Username 123");
  assert.equal(translate("Mis eSIM", "es"), "Mis eSIM");
});
