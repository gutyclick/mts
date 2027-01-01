import test from "node:test";
import assert from "node:assert/strict";
import {
  groupPlanOptions,
  planForDuration,
  allowanceLabel,
} from "../apps/mobile/src/plan-options.ts";
test("plan cards preserve exact SKU/duration and do not manufacture unavailable combinations", () => {
  const plans = [
    {
      id: "standard30",
      dataGb: 20,
      days: 30,
      retailPriceCents: 1900,
      variant: "standard",
    },
    {
      id: "standard7",
      dataGb: 20,
      days: 7,
      retailPriceCents: 1400,
      variant: "standard",
    },
    {
      id: "premium30",
      dataGb: 20,
      days: 30,
      retailPriceCents: 1800,
      variant: "premium",
    },
    { id: "small", dataGb: 1, days: 7, retailPriceCents: 300 },
  ];
  const before = JSON.stringify(plans);
  const groups = groupPlanOptions(plans);
  assert.deepEqual(
    groups.map((group) => group.dataGb),
    [1, 20],
  );
  assert.deepEqual(groups[1].days, [7, 30]);
  assert.equal(groups[1].fromPrice, 1400);
  assert.equal(planForDuration(groups[1], 30).id, "standard30");
  assert.equal(planForDuration(groups[1], 30, "premium30").id, "premium30");
  assert.equal(planForDuration(groups[1], 15), undefined);
  assert.equal(planForDuration(groups[0], 30), undefined);
  assert.equal(JSON.stringify(plans), before);
  assert.equal(allowanceLabel(0.1), "100 MB");
});
