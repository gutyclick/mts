import { Suspense } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { dictionaries, pathFor, type Locale } from "@/lib/i18n";
import type { Destination } from "@/lib/catalog";
import { DestinationFlag } from "../destination-flag";
import { Price } from "../price";
import { DestinationSearch } from "../destination-search";
import { SimMascot } from "../sim-mascot";
import {
  getDestinations,
  getLowestPrices,
  getPopularDestinations,
} from "@/lib/catalog-server";

type Priced = { locale: Locale; items: Destination[] };
/** Second line of the headline: the lowest price among the destinations shown on this page. */
async function HeadlinePrice({ locale, items }: Priced) {
  const prices = Object.values(await getLowestPrices(items));
  if (!prices.length)
    return locale === "es" ? "sin cambiar tu SIM" : "without swapping SIMs";
  return (
    <>
      {locale === "es" ? "desde" : "from"}{" "}
      <Price cents={Math.min(...prices)} locale={locale} short />
    </>
  );
}
function QuickLinks({
  locale,
  items,
  prices = {},
}: Priced & { prices?: Record<string, number> }) {
  return (
    <ul className="hero-quick">
      {items.map((item) => (
        <li key={item.slug}>
          <Link href={pathFor(locale, undefined, item.slug)}>
            <DestinationFlag destination={item} />
            <span>
              <strong>{item.name[locale]}</strong>
              <small>
                {prices[item.slug] ? (
                  <>
                    {locale === "es" ? "desde" : "from"}{" "}
                    <Price cents={prices[item.slug]} locale={locale} short />
                  </>
                ) : locale === "es" ? (
                  "Ver planes"
                ) : (
                  "See plans"
                )}
              </small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
async function PricedQuickLinks({ locale, items }: Priced) {
  return (
    <QuickLinks
      locale={locale}
      items={items}
      prices={await getLowestPrices(items)}
    />
  );
}

export async function Hero({ locale }: { locale: Locale }) {
  const t = dictionaries[locale];
  const es = locale === "es";
  const destinations = await getDestinations();
  const popular = await getPopularDestinations();
  // Europe goes early: it covers several countries with a single plan.
  const quick = [
    ...popular.filter((item) => item.type === "region"),
    ...popular.filter((item) => item.type !== "region"),
  ].slice(0, 4);
  return (
    <section className="hero container">
      <div className="hero-copy">
        <h1>
          {es ? "Internet en tu viaje" : "Internet for your trip"}{" "}
          <span className="hero-accent hero-price">
            {/* The line keeps its height while the price loads. */}
            <Suspense fallback={"\u00a0"}>
              <HeadlinePrice locale={locale} items={popular} />
            </Suspense>
          </span>
        </h1>
        <p className="hero-description">
          {es
            ? `Elige entre ${destinations.length} destinos, recibe tu eSIM por correo y conéctate al llegar, sin cambiar tu tarjeta SIM.`
            : `Choose from ${destinations.length} destinations, get your eSIM by email and connect when you arrive, without swapping your SIM card.`}
        </p>
        <DestinationSearch
          locale={locale}
          items={destinations}
          popular={popular}
        />
        <Suspense fallback={<QuickLinks locale={locale} items={quick} />}>
          <PricedQuickLinks locale={locale} items={quick} />
        </Suspense>
      </div>
      <div className="sim-hero-visual">
        <SimMascot
          variant="traveler"
          locale={locale}
          className="sim-hero-mascot"
          sizes="(max-width: 360px) 110px, (max-width: 650px) 132px, 440px"
          eager
        />
        <div className="sim-hero-status">
          <Check size={20} aria-hidden="true" />
          <div>
            <strong>{t.visualStatus}</strong>
            <span>MyTripSim eSIM</span>
          </div>
        </div>
        <p className="sim-hero-caption">{t.visualLabel}</p>
      </div>
    </section>
  );
}
