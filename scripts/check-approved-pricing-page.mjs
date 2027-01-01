import assert from "node:assert/strict";
const base = process.env.PRICING_CHECK_URL ?? "http://127.0.0.1:3102";
for (const [route, status] of [
  ["/es/esim/europe-33-areas", 200],
  ["/es/esim/europe", 404],
  ["/es/esim/europe-35-areas", 404],
]) {
  const response = await fetch(`${base}${route}`);
  const html = await response.text();
  assert.equal(response.status, status, route);
  assert.ok(
    !html.includes("provider_cost_usd"),
    "Private cost field must not render",
  );
  if (status === 200) {
    assert.ok(html.includes("Región Europa"));
    assert.ok(html.includes("¿Quieres llegar a más países?"));
    assert.ok(html.includes("Precio especial permanente"));
    assert.ok(html.includes("Recomendado"));
    assert.ok(html.includes("coverage-options"));
    assert.ok(html.includes("Plus"));
    assert.ok(html.includes("Marruecos"));
  }
  console.log(`${status} ${route}: passed`);
}
