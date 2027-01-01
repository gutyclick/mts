import type { Plan } from "./types";
export type PlanGroup = {
  dataGb: number;
  plans: Plan[];
  days: number[];
  fromPrice: number;
};
export function groupPlanOptions(plans: Plan[]): PlanGroup[] {
  const groups = new Map<number, Plan[]>();
  for (const plan of plans)
    groups.set(plan.dataGb, [...(groups.get(plan.dataGb) ?? []), plan]);
  return [...groups]
    .sort(([a], [b]) => a - b)
    .map(([dataGb, options]) => ({
      dataGb,
      plans: options,
      days: [...new Set(options.map((plan) => plan.days))].sort(
        (a, b) => a - b,
      ),
      fromPrice: Math.min(...options.map((plan) => plan.retailPriceCents)),
    }));
}
/** Only exact combinations are purchasable. A missing duration never falls back. */
export function planForDuration(
  group: PlanGroup,
  days: number,
  preferredId?: string,
) {
  const options = group.plans.filter((plan) => plan.days === days);
  return (
    options.find((plan) => plan.id === preferredId) ??
    [...options].sort(
      (a, b) =>
        Number((a.variant ?? "standard") !== "standard") -
          Number((b.variant ?? "standard") !== "standard") ||
        a.retailPriceCents - b.retailPriceCents ||
        a.id.localeCompare(b.id),
    )[0]
  );
}
export function allowanceLabel(dataGb: number) {
  return dataGb < 1 ? `${Math.round(dataGb * 1000)} MB` : `${dataGb} GB`;
}
