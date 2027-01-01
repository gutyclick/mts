import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import config from "../next.config.ts";
import { splitPlanFamilies } from "../src/lib/plan-selection.ts";

const checkout = readFileSync("src/components/commerce/checkout.tsx", "utf8");
const fields = readFileSync(
  "src/components/commerce/checkout-payment-fields.tsx",
  "utf8",
);

test("optional choices are folded and required consent comes before every payment button", () => {
  const at = (text) => {
    const index = checkout.indexOf(text);
    assert.ok(index > 0, text);
    return index;
  };
  const open = at('<details className="checkout-extras">');
  const close = checkout.indexOf("</details>", open);
  for (const name of [
    'name="differentRecipient"',
    'name="marketingOptIn"',
    "<CartReminder",
  ])
    assert.ok(at(name) > open && at(name) < close, name);
  for (const name of ['name="compatible"', 'name="terms"'])
    assert.ok(at(name) > close && at(name) < at("<CheckoutPaymentFields"));
});
test("a wallet only opens once the form is valid", () => {
  const click = fields.slice(fields.indexOf("onClick={(event)"));
  assert.match(click, /onExpressClick\(\)/);
  assert.match(
    click,
    /if \(ready\) event\.resolve\(\);\s*else event\.reject\(\)/,
  );
  assert.match(
    checkout,
    /!paymentLocked && !!form\.current\?\.reportValidity\(\)/,
  );
});
test("every page refuses to be framed by other sites", async () => {
  const [rule, pages] = await config.headers();
  const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
  assert.equal(rule.source, "/:path*");
  assert.equal(headers["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(pages.source, "/((?!api/).*)");
  assert.match(pages.headers[0].value, /frame-ancestors 'self'/);
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  // These rules override the pages' own values, and links with a token use no-referrer.
  assert.equal(headers["Referrer-Policy"], undefined);
  // Wallets need the payment permission, so it must never be switched off here.
  assert.doesNotMatch(headers["Permissions-Policy"], /payment/);
});
test("no phone size hides the price on destination cards", () => {
  for (const file of ["marketing", "mobile"])
    assert.doesNotMatch(
      readFileSync(`src/styles/${file}.css`, "utf8"),
      /\.destination-card-body p > span \{\s*display: none/,
    );
});
test("the home headline never invents a price and keeps its parts in selling order", () => {
  const hero = readFileSync("src/components/home/hero.tsx", "utf8");
  const page = readFileSync("src/app/[locale]/page.tsx", "utf8");
  assert.match(hero, /getLowestPrices\(items\)/);
  assert.doesNotMatch(hero, /USD \d/);
  const order = ["<Hero", "<TrustStrip", "<PopularDestinations", "<Steps"].map(
    (name) => page.indexOf(name),
  );
  assert.ok(order.every((at, i) => at > 0 && (!i || at > order[i - 1])));
});
test("phones get chat inside checkout instead of a button over the form", () => {
  const css = readFileSync("src/styles/support.css", "utf8");
  assert.match(
    css,
    /body:has\(\.checkout-form\) \.support-launcher \{\s*display: none/,
  );
  const help = checkout.slice(checkout.indexOf('className="checkout-help"'));
  assert.match(help, /<SupportWidget locale=\{locale\} inline \/>/);
  assert.ok(
    checkout.indexOf("</form>") < checkout.indexOf("<SupportWidget"),
    "outside the form, so opening help can never submit a payment",
  );
});
test("the advertised lowest price is always visible on the destination page", () => {
  const family = (dataGb, minPriceCents, moreOptions) => ({
    dataGb,
    minPriceCents,
    plans: [{ moreOptions }],
  });
  const { main, more } = splitPlanFamilies([
    family(1, 400, true),
    family(3, 800, false),
    family(10, 1900, false),
    family(50, 4500, true),
  ]);
  assert.deepEqual(
    main.map((f) => f.dataGb),
    [1, 3, 10],
  );
  assert.deepEqual(
    more.map((f) => f.dataGb),
    [50],
  );
});
