import manifest from "../data/approved-catalog.json" with { type: "json" };
import { offerState } from "./offer-calendar.ts";
import type { Plan } from "./plan-utils.ts";
export {
  approvedDestinations,
  promotionEligibleDestination,
} from "./catalog-publication.ts";

export const approvedPlans = manifest.plans;
export function applyApprovedCatalog(plans: Plan[], now = new Date()): Plan[] {
  return plans.flatMap((plan) => {
    const entry = approvedPlans[plan.id as keyof typeof approvedPlans];
    if (
      !entry?.visible ||
      plan.coverageCode !== entry.code ||
      plan.dataGb !== entry.dataGb ||
      plan.days !== entry.days
    )
      return [];
    const offer = offerState(entry.offerGroup, now);
    const active = entry.salePriceCents !== null && offer.active;
    return [
      {
        ...plan,
        details: plan.details && {
          ...plan.details,
          activation:
            entry.activation === "First Network Connection"
              ? "network"
              : plan.details.activation,
        },
        retailPriceCents: active
          ? entry.salePriceCents!
          : entry.regularPriceCents,
        regularPriceCents: entry.regularPriceCents,
        offerEndsAt: active ? offer.endsAt : null,
        onSale: active,
        moreOptions: entry.moreOptions,
        recommended: entry.recommended,
        promotionEligible: entry.promotionEligible,
        // `notes` and `variant` are internal working fields and must never reach visitors.
        technical: {
          ipExit: entry.ipExit,
          networks: entry.networks,
          activation: entry.activation,
        },
      },
    ];
  });
}
