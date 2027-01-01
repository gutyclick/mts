"use client";
import { useState } from "react";
import { Check, Globe2, MapPinPlus } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { pathFor } from "@/lib/i18n";
import type { CoverageOption } from "@/lib/regional-families";
import { coverageChanges, matchingCoveragePlan } from "@/lib/regional-families";
import { selectDefaultPlan } from "@/lib/plan-selection";
import { PlanConfigurator } from "./plan-configurator";
import { OfferPrice } from "./offer-price";
import { Price } from "./price";
import countryLabels from "@/data/country-display-names.json";

export function RegionalPlanConfigurator({
  options,
  locale,
  initialPlanId = "",
  initialDays = "",
}: {
  options: CoverageOption[];
  locale: Locale;
  initialPlanId?: string;
  initialDays?: string;
}) {
  const initialOption =
    options.find((o) => o.plans.some((p) => p.id === initialPlanId)) ??
    options[0];
  const defaultSelection = selectDefaultPlan(
    initialOption.plans,
    initialPlanId,
    /^\d+$/.test(initialDays) ? Number(initialDays) : undefined,
  );
  const initial =
    !initialPlanId && !initialDays && !defaultSelection?.recommended
      ? (initialOption.plans.find((p) => p.dataGb === 10 && p.days === 30) ??
        defaultSelection)
      : defaultSelection;
  const [slug, setSlug] = useState(initialOption.destination.slug),
    [planId, setPlanId] = useState(initial?.id ?? "");
  const active = options.find((o) => o.destination.slug === slug) ?? options[0];
  const selected =
    active.plans.find((p) => p.id === planId) ??
    selectDefaultPlan(active.plans);
  const base = matchingCoveragePlan(options[0].plans, selected);
  const reference = base ?? selectDefaultPlan(options[0].plans);
  const es = locale === "es";
  const countryNames = countryLabels as Record<string, Record<Locale, string>>;
  const names = (codes: string[]) =>
    codes.map((code) => countryNames[code]?.[locale] ?? code).join(", ");
  function choose(option: CoverageOption) {
    const next = matchingCoveragePlan(option.plans, selected);
    if (!next) return;
    setSlug(option.destination.slug);
    setPlanId(next.id);
    const query = new URLSearchParams(window.location.search);
    query.set("plan", next.id);
    query.delete("days");
    window.history.replaceState(
      null,
      "",
      `${pathFor(locale, undefined, options[0].destination.slug)}?${query}`,
    );
  }
  return (
    <>
      {options.length > 1 && (
        <section
          className="coverage-selector"
          aria-label={es ? "Elige tu cobertura" : "Choose your coverage"}
        >
          <header className="coverage-heading">
            <span className="coverage-heading-icon">
              <Globe2 size={22} />
            </span>
            <div>
              <p className="eyebrow">
                {es ? "Un viaje, tu cobertura" : "Your trip, your coverage"}
              </p>
              <h2>
                {es
                  ? "¿Quieres llegar a más países?"
                  : "Going to more countries?"}
              </h2>
              <p>
                {es
                  ? "Elige dónde quieres conectarte. Conservamos tus GB y días."
                  : "Choose where you want to connect. Your data and days stay the same."}
              </p>
            </div>
          </header>
          <div
            className="coverage-options"
            role="radiogroup"
            aria-label={es ? "Opciones de cobertura" : "Coverage options"}
            onKeyDown={(event) => {
              if (
                ![
                  "ArrowRight",
                  "ArrowLeft",
                  "ArrowDown",
                  "ArrowUp",
                  "Home",
                  "End",
                ].includes(event.key)
              )
                return;
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  'button[role="radio"]:not(:disabled)',
                ),
              );
              const index = buttons.findIndex((b) => b === event.target);
              if (index < 0 || !buttons.length) return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? buttons.length - 1
                    : (index +
                        (["ArrowRight", "ArrowDown"].includes(event.key)
                          ? 1
                          : -1) +
                        buttons.length) %
                      buttons.length;
              buttons[next].focus();
              buttons[next].click();
            }}
          >
            {options.map((option, index) => {
              const candidate = matchingCoveragePlan(option.plans, selected);
              const checked =
                active.destination.slug === option.destination.slug;
              const changes =
                reference && candidate
                  ? coverageChanges(reference, candidate)
                  : { added: [], removed: [] };
              const delta =
                candidate?.retailPriceCents != null &&
                base?.retailPriceCents != null
                  ? candidate.retailPriceCents - base.retailPriceCents
                  : null;
              const label =
                index === 0
                  ? es
                    ? "Base"
                    : "Base"
                  : option.destination.code === "EU-30"
                    ? "Plus"
                    : option.destination.code === "EU-43"
                      ? es
                        ? "Ampliada + Marruecos"
                        : "Extended + Morocco"
                      : es
                        ? "Ampliada"
                        : "Extended";
              const count = (candidate ?? selectDefaultPlan(option.plans))
                ?.details?.coverage.length;
              return (
                <article
                  key={option.destination.slug}
                  className="coverage-card"
                  data-selected={checked}
                  data-unavailable={!candidate}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={!candidate}
                    onClick={() => choose(option)}
                  >
                    <span className="coverage-card-label">
                      <span>{label}</span>
                      <span className="coverage-check" aria-hidden="true">
                        {checked && <Check size={14} />}
                      </span>
                    </span>
                    <strong className="coverage-card-count">
                      {count ?? "—"}{" "}
                      <span>
                        {es
                          ? "países y territorios"
                          : "countries and territories"}
                      </span>
                    </strong>
                    {candidate ? (
                      <>
                        <span className="coverage-card-price">
                          <OfferPrice plan={candidate} locale={locale} />
                        </span>
                        <span className="coverage-price-difference">
                          {index === 0 ? (
                            es ? (
                              "Tu cobertura de partida"
                            ) : (
                              "Your starting coverage"
                            )
                          ) : delta === null ? (
                            es ? (
                              "Precio total de esta cobertura"
                            ) : (
                              "Total price for this coverage"
                            )
                          ) : delta !== 0 ? (
                            <>
                              {delta > 0 ? "+" : "−"}
                              <Price
                                cents={Math.abs(delta)}
                                locale={locale}
                              />{" "}
                              {es ? "respecto a Base" : "compared with Base"}
                            </>
                          ) : es ? (
                            "Mismo precio que Base"
                          ) : (
                            "Same price as Base"
                          )}
                        </span>
                      </>
                    ) : (
                      <span className="coverage-unavailable">
                        {es
                          ? "No disponible con los GB y días seleccionados"
                          : "Unavailable for the selected data and days"}
                      </span>
                    )}
                  </button>
                  {candidate && reference && index > 0 && (
                    <div className="coverage-differences">
                      <p>
                        <MapPinPlus size={14} />
                        {changes.added.length
                          ? `${es ? "Añade" : "Adds"} ${names(changes.added)}`
                          : es
                            ? "Sin destinos adicionales"
                            : "No additional destinations"}
                      </p>
                      {!!changes.removed.length && (
                        <p className="coverage-removals">
                          {es ? "No incluye" : "Does not include"}{" "}
                          {names(changes.removed)}
                        </p>
                      )}
                    </div>
                  )}
                  {candidate?.details && (
                    <details className="coverage-country-list">
                      <summary>
                        {es
                          ? "Ver todos los destinos"
                          : "View all destinations"}
                      </summary>
                      <p>{names(candidate.details.coverage)}</p>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
      <PlanConfigurator
        key={active.destination.slug}
        locale={locale}
        destination={active.destination}
        plans={active.plans}
        initialPlanId={selected?.id}
        initialDays={initialDays}
        canonicalSlug={options[0].destination.slug}
        onSelectionChange={(plan) => setPlanId(plan.id)}
      />
    </>
  );
}
