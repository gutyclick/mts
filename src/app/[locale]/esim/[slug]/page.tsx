import { notFound, permanentRedirect } from "next/navigation";
import { destinationContent } from "@/lib/destination-content";
import {
  getDestination,
  getLowestPrices,
  getPublishedPlans,
  getRegionalCoverageOptions,
} from "@/lib/catalog-server";
import { destinations } from "@/lib/catalog";
import { isLocale, locales, pathFor } from "@/lib/i18n";
import { internalSlug, localizedSlug } from "@/lib/destination-slugs";
import { destinationTitle, metadata } from "@/lib/seo";
import { DestinationPlanPage } from "@/components/experience/destination-plan-page";
export function generateStaticParams() {
  return locales.flatMap((locale) =>
    destinations.map(({ slug }) => ({
      locale,
      slug: localizedSlug(locale, slug),
    })),
  );
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug: requestedSlug } = await params;
  const slug = internalSlug(requestedSlug);
  const requested = await getDestination(slug);
  if (!isLocale(locale) || !requested) return {};
  const destination =
    requested.type === "region"
      ? (await getRegionalCoverageOptions(requested))[0].destination
      : requested;
  return metadata(
    locale,
    destinationTitle(
      locale,
      destination.name[locale],
      (await getLowestPrices([destination]))[destination.slug],
    ),
    destinationContent(
      locale,
      destination,
      await getPublishedPlans(destination),
    ).description,
    undefined,
    destination.slug,
  );
}
export default async function DestinationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ days?: string; plan?: string }>;
}) {
  const { locale, slug: requestedSlug } = await params;
  const slug = internalSlug(requestedSlug);
  const destination = await getDestination(slug);
  if (!isLocale(locale) || !destination) notFound();
  const { days, plan } = await searchParams;
  if (destination.type === "region") {
    const options = await getRegionalCoverageOptions(destination);
    const canonical = options[0].destination;
    if (canonical.slug !== slug) {
      const previous = options.find((o) => o.destination.slug === slug);
      const chosen =
        previous?.plans.find((p) => p.id === plan) ??
        previous?.plans.find((p) => p.dataGb === 10 && p.days === 30) ??
        previous?.plans[0];
      const query = new URLSearchParams();
      if (chosen) query.set("plan", chosen.id);
      if (days) query.set("days", days);
      permanentRedirect(
        `${pathFor(locale, undefined, canonical.slug)}${query.size ? "?" + query : ""}`,
      );
    }
  }
  return (
    <DestinationPlanPage
      locale={locale}
      destination={destination}
      initialDays={days}
      initialPlanId={plan}
    />
  );
}
