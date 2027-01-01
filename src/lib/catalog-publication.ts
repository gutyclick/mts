import publication from "../data/approved-destinations.json" with { type: "json" };
import type { Destination } from "./catalog.ts";
const names: Record<string, { es: string; en: string }> = {
  "EU-33": { es: "Europa 33", en: "Europe 33" },
  "EU-30": { es: "Europa Plus 34", en: "Europe Plus 34" },
  "EU-43": { es: "Europa 41 + Marruecos", en: "Europe 41 + Morocco" },
};
export function approvedDestinations(items: Destination[]): Destination[] {
  return items.flatMap((d) => {
    const entry = publication[d.code as keyof typeof publication];
    return entry
      ? [
          {
            ...d,
            name: names[d.code] ?? d.name,
            planCount: entry.planCount,
            dataMinGb: entry.dataMinGb,
            dataMaxGb: entry.dataMaxGb,
          },
        ]
      : [];
  });
}
export function promotionEligibleDestination(code: string) {
  return (
    publication[code as keyof typeof publication]?.promotionEligible === true
  );
}
