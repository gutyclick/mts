import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { parse } from "csv-parse/sync";
const source = process.argv[2];
assert.ok(source, "Provide the approved CSV path");
const raw = fs.readFileSync(source, "utf8");
const rows = parse(raw, { columns: true, bom: true, skip_empty_lines: true });
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const save = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + "\n");
const folder = "private-data/pricing-audit/november-2026";
fs.mkdirSync(folder, { recursive: true });
const snapshotPath = `${folder}/before.json`;
if (!fs.existsSync(snapshotPath))
  save(snapshotPath, read("src/data/retail-prices.json"));
const before = read(snapshotPath);
const plans = Object.values(read("src/data/plans.json")).flat();
const publicRows = {};
const privateRows = [];
const audit = [];
const missing = [];
const ids = new Set();
const cents = (v) => {
  const n = Number(v) * 100;
  assert.ok(Number.isSafeInteger(n) && n > 0, `Invalid price ${v}`);
  return n;
};
for (const row of rows) {
  assert.ok(!ids.has(row.provider_sku), `Duplicate ${row.provider_sku}`);
  ids.add(row.provider_sku);
  const regular = cents(row.retail_price_usd),
    sale = row.sale_price_usd ? cents(row.sale_price_usd) : null;
  const b2b = ["aliada", "socio", "premium"].map((t) =>
    cents(row[`b2b_price_${t}_usd`]),
  );
  assert.equal(regular % 100, 0);
  b2b.forEach((p) => assert.equal(p % 50, 0));
  const visible =
    row.visible.toLowerCase() === "true" && row.status.startsWith("Publicar");
  if (visible) {
    assert.ok(regular >= b2b[2]);
    if (sale) assert.ok(sale >= b2b[2] && sale < regular);
  }
  const plan = plans.find((p) => p.id === row.provider_sku);
  if (visible && !plan) missing.push(row.provider_sku);
  if (plan) {
    assert.equal(plan.dataGb, Number(row.data_gb));
    assert.equal(plan.days, Number(row.validity_days));
    assert.equal(plan.coverageCode, row.code);
  }
  const group = row.offer_group
    ? row.offer_group.startsWith("Ancla")
      ? "Ancla"
      : row.offer_group[0]
    : "";
  if (sale) assert.ok(["Ancla", "A", "B", "C", "D"].includes(group));
  publicRows[row.provider_sku] = {
    code: row.code,
    dataGb: Number(row.data_gb),
    days: Number(row.validity_days),
    visible: visible && !!plan,
    regularPriceCents: regular,
    salePriceCents: sale,
    offerGroup: group,
    moreOptions: row.status.includes("más opciones"),
    recommended: row.status === "Publicar (recomendado)",
    promotionEligible:
      visible &&
      !row.status.includes("sin destacar") &&
      !row.status.includes("sin promocionar"),
    variant: row.variant,
    ipExit: row.ip_exit,
    networks: row.networks,
    activation: row.activation,
    notes: row.notes,
  };
  privateRows.push({
    ...row,
    regular_cents: regular,
    sale_cents: sale,
    aliada_cents: b2b[0],
    socio_cents: b2b[1],
    premium_cents: b2b[2],
    offer_key: group,
    approved_visible: visible && !!plan,
  });
  const cost = Number(row.provider_cost_usd),
    old = before[row.provider_sku] / 100;
  const margin = (p) => ((p - cost) / p) * 100;
  audit.push({
    sku: row.provider_sku,
    destination: row.destination,
    visible: visible && !!plan,
    cost_usd: cost,
    previous_usd: Number.isFinite(old) ? old : null,
    regular_usd: regular / 100,
    sale_usd: sale ? sale / 100 : null,
    previous_margin_pct: Number.isFinite(old) ? margin(old) : null,
    regular_margin_pct: margin(regular / 100),
    regular_delta_pp: Number.isFinite(old)
      ? margin(regular / 100) - margin(old)
      : null,
    sale_margin_pct: sale ? margin(sale / 100) : null,
    sale_delta_pp:
      sale && Number.isFinite(old) ? margin(sale / 100) - margin(old) : null,
    regular_markup_pct: ((regular / 100 - cost) / cost) * 100,
    offer_group: group,
    offer_window: row.offer_window,
  });
}
save("src/data/approved-catalog.json", {
  sourceSha256: createHash("sha256").update(raw).digest("hex"),
  plans: publicRows,
});
const destinationPolicy = {};
for (const p of Object.values(publicRows).filter((p) => p.visible)) {
  const d = destinationPolicy[p.code] ?? {
    planCount: 0,
    promotionEligible: false,
    dataMinGb: p.dataGb,
    dataMaxGb: p.dataGb,
  };
  d.planCount++;
  d.dataMinGb = Math.min(d.dataMinGb, p.dataGb);
  d.dataMaxGb = Math.max(d.dataMaxGb, p.dataGb);
  d.promotionEligible ||= p.promotionEligible;
  destinationPolicy[p.code] = d;
}
save("src/data/approved-destinations.json", destinationPolicy);
save(
  "src/data/retail-prices.json",
  Object.fromEntries(
    Object.entries(publicRows)
      .filter(([, p]) => p.visible)
      .map(([id, p]) => [id, p.regularPriceCents]),
  ),
);
save(`${folder}/source.json`, privateRows);
save(`${folder}/audit.json`, audit);
fs.copyFileSync(source, `${folder}/approved-source.csv`);
const cols = Object.keys(audit[0]);
fs.writeFileSync(
  `${folder}/audit.csv`,
  [
    cols.join(","),
    ...audit.map((r) => cols.map((k) => JSON.stringify(r[k] ?? "")).join(",")),
  ].join("\n") + "\n",
);
const visible = audit.filter((r) => r.visible),
  compared = visible.filter((r) => r.previous_usd !== null);
const up = compared.filter((r) => r.regular_delta_pp > 0.00001),
  down = compared.filter((r) => r.regular_delta_pp < -0.00001);
const lines = [
  "# Auditoría de precios — noviembre 2026",
  "",
  `Fuente: CSV aprobado (${rows.length} SKUs). ${visible.length} publicables con identidad local; ${missing.length} pendientes: ${missing.join(", ")}.`,
  "",
  "Margen bruto = (venta − costo del CSV) / venta. Cambio en puntos porcentuales (pp). Markup = (venta − costo) / costo. No incluye comisiones de pago, impuestos, SimCoins ni gastos operativos. El costo del CSV se mantiene constante en ambos lados: no mide cambios históricos del costo. Comparación por SKU, sin ponderar por ventas; referencia anterior: snapshot local de retail-prices.json (no se presenta como captura de producción).",
  "",
  `${compared.length} SKUs visibles comparables: ${up.length} aumentan margen regular, ${down.length} lo reducen, ${compared.length - up.length - down.length} sin cambio. ${visible.length - compared.length} sin precio anterior comparable.`,
  "",
  "## Mayores reducciones de margen regular",
  "",
  "| Destino | SKU | Antes USD | Regular USD | Costo USD | Margen antes | Margen nuevo | Cambio pp |",
  "|---|---|---:|---:|---:|---:|---:|---:|",
  ...[...down]
    .sort((a, b) => a.regular_delta_pp - b.regular_delta_pp)
    .slice(0, 20)
    .map(
      (r) =>
        `| ${r.destination} | ${r.sku} | ${r.previous_usd} | ${r.regular_usd} | ${r.cost_usd} | ${r.previous_margin_pct.toFixed(2)}% | ${r.regular_margin_pct.toFixed(2)}% | ${r.regular_delta_pp.toFixed(2)} |`,
    ),
  "",
  "## Mayores aumentos de margen regular",
  "",
  "| Destino | SKU | Antes USD | Regular USD | Costo USD | Margen antes | Margen nuevo | Cambio pp |",
  "|---|---|---:|---:|---:|---:|---:|---:|",
  ...[...up]
    .sort((a, b) => b.regular_delta_pp - a.regular_delta_pp)
    .slice(0, 20)
    .map(
      (r) =>
        `| ${r.destination} | ${r.sku} | ${r.previous_usd} | ${r.regular_usd} | ${r.cost_usd} | ${r.previous_margin_pct.toFixed(2)}% | ${r.regular_margin_pct.toFixed(2)}% | ${r.regular_delta_pp.toFixed(2)} |`,
    ),
  "",
  "## Ofertas (separadas del precio regular)",
  "",
  "| Destino | SKU | Regular USD | Oferta USD | Margen oferta | Cambio vs anterior pp | Ventana |",
  "|---|---|---:|---:|---:|---:|---|",
  ...visible
    .filter((r) => r.sale_usd)
    .map(
      (r) =>
        `| ${r.destination} | ${r.sku} | ${r.regular_usd} | ${r.sale_usd} | ${r.sale_margin_pct.toFixed(2)}% | ${r.sale_delta_pp?.toFixed(2) ?? "Sin anterior"} | ${r.offer_window} |`,
    ),
  "",
  "El detalle completo está en audit.csv y audit.json. Los datos financieros privados quedan fuera de public/ y de los imports del cliente.",
];
fs.writeFileSync(`${folder}/AUDITORIA.md`, lines.join("\n") + "\n");
console.log(
  JSON.stringify({
    rows: rows.length,
    publicable: visible.length,
    marginIncreases: up.length,
    marginDecreases: down.length,
    unchanged: compared.length - up.length - down.length,
    missing,
  }),
);
