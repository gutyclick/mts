import Link from "next/link";
import type { Destination } from "@/lib/catalog";
import { getDestinations, getPublishedPlans } from "@/lib/catalog-server";
import { pathFor, type Locale } from "@/lib/i18n";
import { OfferPrice } from "../offer-price";

export async function EuropeComparison({
  destination,
  locale,
}: {
  destination: Destination;
  locale: Locale;
}) {
  const es = locale === "es";
  const destinations = await getDestinations();
  const europe = destinations.find((d) => d.code === "EU-33");
  if (!europe) return null;
  const core = (await getPublishedPlans(europe)).find(
    (p) => p.dataGb === 10 && p.days === 30,
  );
  if (!core) return null;
  if (
    destination.type === "country" &&
    core.details?.coverage.includes(destination.code)
  ) {
    const country = (await getPublishedPlans(destination)).find(
      (p) => p.dataGb === 10 && p.days === 30,
    );
    if (!country?.retailPriceCents || !core.retailPriceCents) return null;
    const difference = core.retailPriceCents - country.retailPriceCents;
    return (
      <aside className="empty-state">
        <Link href={pathFor(locale, undefined, europe.slug)}>
          {difference === 100
            ? es
              ? "Por $1 más, 33 países"
              : "33 countries for $1 more"
            : es
              ? "También puedes elegir Región Europa: 10 GB / 30 días"
              : "You can also choose the Europe region: 10 GB / 30 days"}
          {" · "}
          <OfferPrice plan={core} locale={locale} />
        </Link>
      </aside>
    );
  }
  return null;
}
