import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { catalogDestinations } from "./catalog";
import {
  canonicalRegion,
  collapseRegionalDestinations,
  regionalFamily,
} from "./regional-families";
import { getPlans as getLocalPlans } from "./plans";
import { catalogConfig, createCatalogAPI } from "./supabase/catalog-api";
import type { Destination } from "./catalog";
import type { Plan } from "./plan-utils";
import { curateCatalog, isCommerciallyAllowed } from "./catalog-curation";
import connectivityEvidence from "../data/catalog-connectivity-evidence.json";
import regionalPolicy from "../data/regional-catalog-policy.json";
import {
  applyApprovedCatalog,
  approvedDestinations,
  promotionEligibleDestination,
} from "./approved-catalog";
import { withDestinationArtwork } from "./catalog-artwork";

async function api() {
  const config = catalogConfig(process.env);
  if (!config) return null;
  // Connected catalogs render at request time, including routes with static params.
  await connection();
  return createCatalogAPI(config);
}
const getRawDestinations = cache(async (): Promise<Destination[]> => {
  const client = await api();
  const items = client ? await client.destinations() : catalogDestinations;
  return items.map(withDestinationArtwork);
});
export const getDestinations = cache(async (): Promise<Destination[]> => {
  const all = await getRawDestinations();
  return collapseRegionalDestinations(approvedDestinations(all));
});
export const getDestination = cache(async (slug: string) => {
  const all = approvedDestinations(await getRawDestinations());
  const destination = all.find((d) => d.slug === slug);
  if (!destination) return undefined;
  const canonical = canonicalRegion(destination, all);
  return canonical.slug === destination.slug ? canonical : destination;
});
export const getRegionalCoverageOptions = cache(
  async (destination: Destination) => {
    const all = approvedDestinations(await getRawDestinations());
    const canonical = canonicalRegion(destination, all);
    const family = regionalFamily(destination.slug);
    const variants = family
      ? all.filter((d) => family.slugs.includes(d.slug))
      : [destination];
    const sorted = [
      canonical,
      ...variants.filter((d) => d.slug !== canonical.slug),
    ];
    return Promise.all(
      sorted.map(async (d) => ({
        destination: d,
        plans: await getPlanOptions(d),
      })),
    );
  },
);
export const getPublishedPlans = cache(async (destination: Destination) => {
  const client = await api();
  const plans = client
    ? await client.plans(destination.slug)
    : getLocalPlans(destination);
  await connection();
  return applyApprovedCatalog(plans);
});
const getMerchandising = cache(async () => {
  const client = await api();
  return client ? client.merchandising() : null;
});
export const getCuratedCatalog = cache(async (destination: Destination) => {
  const [plans, config] = await Promise.all([
    getPublishedPlans(destination),
    getMerchandising(),
  ]);
  const available = config ? new Set(config.availableIds) : null;
  const destinationConfig = config?.destinations.find(
    (d) => d.destination_slug === destination.slug,
  );
  return curateCatalog({
    plans: available ? plans.filter((p) => available.has(p.id)) : plans,
    destinationCode: destination.code,
    destinationType: destination.type,
    overrides: config?.overrides,
    approvedModes: destinationConfig?.approval_verified
      ? destinationConfig.approved_modalities
      : undefined,
    evidence: connectivityEvidence,
  });
});
export async function getCommercialPlans(destination: Destination) {
  const [plans, config] = await Promise.all([
    getPublishedPlans(destination),
    getMerchandising(),
  ]);
  return plans.filter(
    (p) =>
      isCommerciallyAllowed(p.id, config?.overrides ?? []) &&
      (!config || config.availableIds.includes(p.id)),
  );
}
export async function getPopularDestinations() {
  const items = await getDestinations();
  return [
    "japan",
    "united-states",
    "france",
    "italy",
    "europe",
    "thailand",
  ].flatMap((slug) => {
    const source =
      regionalPolicy.groups.find((g) => g.canonicalSlugs.includes(slug))
        ?.sourceSlug ?? slug;
    return items.filter(
      (d) => d.slug === source && promotionEligibleDestination(d.code),
    );
  });
}

/** Lowest price a visitor can buy right now, from the same plans as each destination page. */
export async function getLowestPrices(items: Destination[]) {
  const entries = await Promise.all(
    items.map(async (destination) => {
      try {
        const prices = (await getPlanOptions(destination)).map(
          (plan) => plan.retailPriceCents!,
        );
        return prices.length
          ? [[destination.slug, Math.min(...prices)] as const]
          : [];
      } catch {
        return [];
      }
    }),
  );
  return Object.fromEntries(entries.flat());
}

let priceList: { at: number; prices: Promise<Record<string, number>> } | null =
  null;
/** "From" price of every destination. One catalog read, reused for five minutes. */
export async function getAllLowestPrices() {
  const items = await getDestinations();
  const client = await api();
  if (!client) return getLowestPrices(items);
  if (!priceList || Date.now() - priceList.at > 300_000) {
    const entry = {
      at: Date.now(),
      prices: Promise.all([client.allPlans(), getMerchandising()]).then(
        ([rows, config]) => {
          const prices: Record<string, number> = {};
          for (const destination of items) {
            const cents = applyApprovedCatalog(
              rows
                .filter((r) => r.slug === destination.slug)
                .map((r) => r.plan),
            )
              .filter((p) => isSellable(p, destination, config))
              .map((p) => p.retailPriceCents!);
            if (cents.length) prices[destination.slug] = Math.min(...cents);
          }
          return prices;
        },
      ),
    };
    priceList = entry;
    // A failed read is not kept: the next visit tries again.
    entry.prices.catch(() => {
      if (priceList === entry) priceList = null;
    });
  }
  return priceList.prices.catch(() => ({}) as Record<string, number>);
}

function isSellable(
  p: Plan,
  destination: Destination,
  config: Awaited<ReturnType<typeof getMerchandising>>,
) {
  return (
    isCommerciallyAllowed(p.id, config?.overrides ?? []) &&
    (!config || config.availableIds.includes(p.id)) &&
    p.kind === "fixed" &&
    p.coverageCode === destination.code &&
    p.details?.dataGb === p.dataGb &&
    p.details.days === p.days &&
    Number.isSafeInteger(p.retailPriceCents) &&
    p.retailPriceCents! > 0 &&
    (destination.type === "region" ||
      p.details.coverage.includes(destination.code)) &&
    p.details.networks.some(
      (n) =>
        n.operators.length > 0 &&
        (destination.type === "region" || n.countryCode === destination.code),
    )
  );
}

/** Full exact SKU matrix for local review; no approval/publication state is written. */
export const getPreviewPlanOptions = cache(async (destination: Destination) => {
  const [plans, config] = await Promise.all([
    getPublishedPlans(destination),
    getMerchandising(),
  ]);
  return plans.filter((p) => isSellable(p, destination, config));
});

/** All real standard GB/day combinations; variants retain existing commercial approvals. */
export const getPlanOptions = cache(async (destination: Destination) => {
  return getPreviewPlanOptions(destination);
});
