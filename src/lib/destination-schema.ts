import type { Destination } from "./catalog";
import { pathFor, type Locale } from "./i18n.ts";
import type { Plan } from "./plan-utils";
import { absoluteUrl, siteUrl } from "./seo.ts";

/** Customer-facing plan name. Supplier suffixes and internal codes never leave the catalog. */
export function publicPlanName(
  locale: Locale,
  destination: Pick<Destination, "name">,
  plan: Pick<Plan, "dataGb" | "days">,
) {
  const data =
    plan.dataGb < 1
      ? `${Math.round(plan.dataGb * 1000)} MB`
      : `${plan.dataGb} GB`;
  return locale === "es"
    ? `eSIM ${destination.name.es} ${data} · ${plan.days} días`
    : `${destination.name.en} eSIM ${data} · ${plan.days} days`;
}
function planUrl(locale: Locale, destination: Destination, plan: Plan) {
  return absoluteUrl(
    `${pathFor(locale, undefined, destination.slug)}?plan=${encodeURIComponent(plan.id)}`,
  );
}
export function destinationListSchema(
  locale: Locale,
  destination: Destination,
  plans: Plan[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${destination.name[locale]} eSIM`,
    url: absoluteUrl(pathFor(locale, undefined, destination.slug)),
    inLanguage: locale,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: plans.length,
      itemListElement: plans.map((plan, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: publicPlanName(locale, destination, plan),
        url: planUrl(locale, destination, plan),
      })),
    },
  };
}
/** Offers use exactly the USD prices shown on the page. Returns null rather than inventing one. */
export function destinationProductSchema(
  locale: Locale,
  destination: Destination,
  plans: Plan[],
  description: string,
) {
  const priced = plans.filter(
    (plan) =>
      Number.isInteger(plan.retailPriceCents) && plan.retailPriceCents! > 0,
  );
  if (!priced.length) return null;
  const price = (cents: number) => (cents / 100).toFixed(2);
  const cents = priced.map((plan) => plan.retailPriceCents!);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name:
      locale === "es"
        ? `eSIM para ${destination.name.es}`
        : `${destination.name.en} travel eSIM`,
    description,
    // Flags and vector illustrations are not accepted as product photography.
    image: absoluteUrl(
      destination.artworkKind === "banner"
        ? destination.image
        : "/opengraph-image",
    ),
    url: absoluteUrl(pathFor(locale, undefined, destination.slug)),
    brand: { "@type": "Brand", name: "MyTripSim" },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: price(Math.min(...cents)),
      highPrice: price(Math.max(...cents)),
      offerCount: priced.length,
      offers: priced.map((plan) => ({
        "@type": "Offer",
        name: publicPlanName(locale, destination, plan),
        sku: plan.id,
        url: planUrl(locale, destination, plan),
        priceCurrency: "USD",
        price: price(plan.retailPriceCents!),
        ...(plan.onSale && plan.offerEndsAt
          ? { priceValidUntil: plan.offerEndsAt }
          : {}),
        availability: "https://schema.org/InStock",
        seller: { "@id": `${siteUrl}/#organization` },
      })),
    },
  };
}
