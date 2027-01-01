import {
  getDestinations,
  getPlanOptions,
  getPopularDestinations,
} from "@/lib/catalog-server";
import { mobileJson } from "@/lib/mobile/server";
import { connectivityMode } from "@/lib/catalog-curation";

export async function GET(request: Request) {
  try {
    const destinations = await getDestinations();
    const params = new URL(request.url).searchParams;
    const slug = params.get("destination");
    const locale = params.get("locale") === "en" ? "en" : "es";
    if (!slug)
      return mobileJson({
        destinations,
        popular: (await getPopularDestinations()).map((item) => item.slug),
      });
    // Discovery and direct plan access share the same published destination set.
    const destination = destinations.find((item) => item.slug === slug);
    if (!destination) return mobileJson({ error: "not_found" }, 404);
    const plans = await getPlanOptions(destination);
    return mobileJson({
      destination,
      plans: plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        dataGb: plan.dataGb,
        days: plan.days,
        retailPriceCents: plan.retailPriceCents,
        currency: "USD",
        activation: plan.details?.activation,
        networks: plan.details?.networks.flatMap((network) =>
          network.operators.map((operator) => operator.name),
        ),
        coverage: plan.details?.coverage,
        coverageNames: plan.details?.coverage.map(
          (code) =>
            destinations.find(
              (item) => item.type === "country" && item.code === code,
            )?.name[locale] ?? code,
        ),
        technologies: plan.details?.technologies,
        variant: connectivityMode(plan),
        topUp: plan.details?.topUp,
        apn: plan.details?.apn,
        fairUse: plan.details?.fairUse,
      })),
    });
  } catch {
    return mobileJson({ error: "catalog_unavailable" }, 503);
  }
}
