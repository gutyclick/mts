import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, Home } from "lucide-react";
import { OfferPrice } from "@/components/offer-price";
import { JsonLd } from "@/components/seo/json-ld";
import {
  getDestination,
  getPlanOptions,
  getRegionalCoverageOptions,
} from "@/lib/catalog-server";
import { publicPlanName } from "@/lib/destination-schema";
import { guideIndexCopy, guides } from "@/lib/guide-content";
import {
  guideKeys,
  guidePath,
  guideTopics,
  type GuideKey,
} from "@/lib/guide-routes";
import { isLocale, pathFor, type Locale } from "@/lib/i18n";
import {
  absoluteUrl,
  breadcrumbSchema,
  localizedMetadata,
  siteUrl,
} from "@/lib/seo";

type IndexProps = { params: Promise<{ locale: string }> };
type GuideProps = { params: Promise<{ locale: string; guide: string }> };

// Each language has its own folder; the other language's address is not a duplicate page.
export function guideRoutes(routeLocale: Locale) {
  const resolve = (guide: string) =>
    guideKeys.find((key) => guideTopics[key][routeLocale] === guide);
  return {
    async indexMetadata({ params }: IndexProps): Promise<Metadata> {
      if ((await params).locale !== routeLocale) return {};
      const copy = guideIndexCopy[routeLocale];
      return localizedMetadata(routeLocale, copy.title, copy.description, {
        en: guidePath("en"),
        es: guidePath("es"),
      });
    },
    async IndexPage({ params }: IndexProps) {
      const { locale } = await params;
      if (!isLocale(locale) || locale !== routeLocale) notFound();
      return <GuideIndex locale={routeLocale} />;
    },
    guideParams: () => [
      ...guideKeys.map((key) => ({
        locale: routeLocale,
        guide: guideTopics[key][routeLocale],
      })),
    ],
    async guideMetadata({ params }: GuideProps): Promise<Metadata> {
      const { locale, guide } = await params;
      const key = resolve(guide);
      if (locale !== routeLocale || !key) return {};
      const content = guides[routeLocale][key];
      return localizedMetadata(
        routeLocale,
        content.title,
        content.description,
        { en: guidePath("en", key), es: guidePath("es", key) },
      );
    },
    async GuidePage({ params }: GuideProps) {
      const { locale, guide } = await params;
      const key = resolve(guide);
      if (locale !== routeLocale || !key) notFound();
      return <GuideArticle locale={routeLocale} guide={key} />;
    },
  };
}

function Breadcrumb({ locale, current }: { locale: Locale; current?: string }) {
  const es = locale === "es",
    label = es ? "Guías" : "Guides";
  return (
    <nav
      className="destination-breadcrumb"
      aria-label={es ? "Ruta de navegación" : "Breadcrumb"}
    >
      <ol>
        <li>
          <Link href={pathFor(locale)}>
            <Home size={14} aria-hidden="true" />
            {es ? "Inicio" : "Home"}
          </Link>
        </li>
        <li>
          <ChevronRight size={13} aria-hidden="true" />
          {current ? (
            <Link href={guidePath(locale)}>{label}</Link>
          ) : (
            <span aria-current="page">{label}</span>
          )}
        </li>
        {current && (
          <li>
            <ChevronRight size={13} aria-hidden="true" />
            <span aria-current="page">{current}</span>
          </li>
        )}
      </ol>
    </nav>
  );
}

function GuideCards({ locale, except }: { locale: Locale; except?: GuideKey }) {
  return (
    <ul className="travel-guide-cards">
      {guideKeys
        .filter((key) => key !== except)
        .map((key) => (
          <li key={key}>
            <Link href={guidePath(locale, key)}>
              <strong>{guides[locale][key].title}</strong>
              <span>{guides[locale][key].intro}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
    </ul>
  );
}

function GuideIndex({ locale }: { locale: Locale }) {
  const copy = guideIndexCopy[locale];
  return (
    <div className="container travel-guide">
      <Breadcrumb locale={locale} />
      <header>
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
      </header>
      <GuideCards locale={locale} />
    </div>
  );
}

async function guidePlans(slug: string) {
  const requested = await getDestination(slug);
  if (!requested) return null;
  if (requested.type !== "region")
    return { destination: requested, plans: await getPlanOptions(requested) };
  return (await getRegionalCoverageOptions(requested))[0];
}

async function GuideArticle({
  locale,
  guide: key,
}: {
  locale: Locale;
  guide: GuideKey;
}) {
  const es = locale === "es",
    guide = guides[locale][key];
  const live = guide.destination ? await guidePlans(guide.destination) : null;
  const plans = (live?.plans ?? [])
    .filter((plan) => plan.retailPriceCents)
    .sort((a, b) => a.dataGb - b.dataGb || a.days - b.days);
  const related = (await Promise.all((guide.related ?? []).map(guidePlans)))
    .filter((item) => item !== null)
    .flatMap((item) => {
      const cheapest = item.plans
        .filter((plan) => plan.retailPriceCents)
        .sort((a, b) => a.retailPriceCents! - b.retailPriceCents!)[0];
      return cheapest ? [{ ...item, cheapest }] : [];
    });
  return (
    <div className="container travel-guide">
      <JsonLd
        data={breadcrumbSchema([
          { name: es ? "Inicio" : "Home", path: pathFor(locale) },
          { name: es ? "Guías" : "Guides", path: guidePath(locale) },
          { name: guide.title, path: guidePath(locale, key) },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.title,
          description: guide.description,
          inLanguage: locale,
          mainEntityOfPage: absoluteUrl(guidePath(locale, key)),
          author: { "@id": `${siteUrl}/#organization` },
          publisher: { "@id": `${siteUrl}/#organization` },
        }}
      />
      <Breadcrumb locale={locale} current={guide.title} />
      <article>
        <header>
          <h1>{guide.title}</h1>
          <p>{guide.intro}</p>
        </header>
        {live && !!plans.length && (
          <section>
            <h2>
              {es
                ? `Planes y precios para ${live.destination.name.es}`
                : `Plans and prices for ${live.destination.name.en}`}
            </h2>
            <ul className="travel-guide-plans">
              {plans.map((plan) => (
                <li key={plan.id}>
                  <Link
                    href={`${pathFor(locale, undefined, live.destination.slug)}?plan=${encodeURIComponent(plan.id)}`}
                    aria-label={publicPlanName(locale, live.destination, plan)}
                  >
                    <span>
                      {plan.allowance} · {plan.days} {es ? "días" : "days"}
                    </span>
                    <strong>
                      <OfferPrice plan={plan} locale={locale} />
                    </strong>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {related.length > 0 && (
          <section>
            <h2>{es ? "Compara también" : "Also compare"}</h2>
            <ul className="travel-guide-plans">
              {related.map(({ destination, cheapest }) => (
                <li key={destination.slug}>
                  <Link href={pathFor(locale, undefined, destination.slug)}>
                    <span>
                      {es
                        ? `eSIM para ${destination.name.es}`
                        : `${destination.name.en} eSIM`}
                    </span>
                    <strong>
                      {es ? "Desde " : "From "}
                      <OfferPrice plan={cheapest} locale={locale} />
                    </strong>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {guide.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.body.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {section.list && (
              <ul>
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <p className="travel-guide-actions">
          <Link
            className="button button-primary"
            href={
              live
                ? pathFor(locale, undefined, live.destination.slug)
                : pathFor(locale, "destinations")
            }
          >
            {live
              ? es
                ? `Ver la eSIM para ${live.destination.name.es}`
                : `See the ${live.destination.name.en} eSIM`
              : es
                ? "Buscar mi destino"
                : "Find my destination"}
          </Link>
          <Link href={pathFor(locale, "compatibility")}>
            {es ? "Comprobar mi teléfono" : "Check my phone"}
          </Link>
        </p>
      </article>
      <aside>
        <h2>{es ? "Más guías" : "More guides"}</h2>
        <GuideCards locale={locale} except={key} />
      </aside>
    </div>
  );
}
