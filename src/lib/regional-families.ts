import families from "../data/regional-families.json" with { type: "json" };
import type { Destination } from "./catalog.ts";
import type { Plan } from "./plan-utils.ts";
import { connectivityMode } from "./catalog-curation.ts";

export type CoverageOption = { destination: Destination; plans: Plan[] };
export function regionalFamily(slug: string) {
  return families.find((f) => f.slugs.includes(slug));
}
export function canonicalRegion(
  destination: Destination,
  items: Destination[],
): Destination {
  const family =
    destination.type === "region"
      ? regionalFamily(destination.slug)
      : undefined;
  if (!family) return destination;
  const candidates = items.filter((d) => family.slugs.includes(d.slug));
  const base =
    candidates.find((d) => d.slug === family.baseSlug) ?? candidates[0];
  if (!base) return destination;
  return {
    ...base,
    name: { es: `Región ${family.name.es}`, en: `${family.name.en} region` },
    aliases: [
      ...new Set(
        candidates.flatMap((d) => [...d.aliases, d.name.es, d.name.en]),
      ),
    ],
  };
}
export function collapseRegionalDestinations(
  items: Destination[],
): Destination[] {
  return items.flatMap((d) => {
    const canonical = canonicalRegion(d, items);
    return d.slug === canonical.slug ? [canonical] : [];
  });
}
export function matchingCoveragePlan(
  plans: Plan[],
  selected: Plan | undefined,
) {
  if (!selected) return undefined;
  return plans.find(
    (p) =>
      p.dataGb === selected.dataGb &&
      p.days === selected.days &&
      connectivityMode(p) === connectivityMode(selected),
  );
}
export function coverageChanges(base: Plan, candidate: Plan) {
  const previous = base.details?.coverage ?? [],
    next = candidate.details?.coverage ?? [];
  return {
    added: next.filter((c) => !previous.includes(c)),
    removed: previous.filter((c) => !next.includes(c)),
  };
}
