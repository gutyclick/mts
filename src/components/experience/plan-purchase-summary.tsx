import {
  CalendarDays,
  Clock3,
  Gauge,
  RadioTower,
  Settings2,
  Wifi,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { Destination } from "@/lib/catalog";
import type { Plan } from "@/lib/plan-utils";
import { experienceCopy } from "@/lib/experience-copy";
import { AddToCart } from "../commerce/add-to-cart";
import { CompatibilityChecker } from "@/components/compatibility-checker";
import { PlanInformation } from "./plan-information";
import { PlanNetworkDetails } from "./plan-network-details";
import { PlanVariant } from "../plan-variant";
import { OfferPrice } from "@/components/offer-price";

export function PlanPurchaseSummary({
  locale,
  destination,
  plan,
}: {
  locale: Locale;
  destination: Destination;
  plan: Plan;
}) {
  const c = experienceCopy[locale];
  const es = locale === "es";
  const details = plan.details;
  const operators = [
    ...new Set(
      details?.networks.flatMap((group) =>
        group.operators.map((operator) => operator.name),
      ) ?? [],
    ),
  ];
  const activation = details
    ? (es
        ? {
            network: "Al conectarse por primera vez a la red",
            installation: "Al instalar la eSIM",
            purchase: "Después de la compra",
          }
        : {
            network: "On the first network connection",
            installation: "When the eSIM is installed",
            purchase: "After purchase",
          })[details.activation]
    : c.pending;
  return (
    <section
      className="plan-purchase-summary"
      aria-label={
        es ? "Resumen del plan seleccionado" : "Selected plan summary"
      }
    >
      <header className="selected-plan-heading">
        <h2>{es ? "Tu selección" : "Your selection"}</h2>
        <span className="selected-plan-tag">{c.fixed}</span>
      </header>
      <div className="selected-plan-commercial">
        <PlanVariant plan={plan} locale={locale} />
        {plan.retailPriceCents != null && (
          <strong className="selected-plan-price">
            <OfferPrice plan={plan} locale={locale} />
          </strong>
        )}
      </div>
      {plan.recommended && (
        <p className="pc-recommended-badge">
          {es ? "Recomendado" : "Recommended"}
        </p>
      )}
      <div
        className="selected-plan-stats"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <div>
          <Wifi size={21} aria-hidden="true" />
          <strong>{plan.allowance}</strong>
        </div>
        <div>
          <CalendarDays size={20} aria-hidden="true" />
          <strong>
            {plan.days} <span>{plan.days === 1 ? c.day : c.days}</span>
          </strong>
        </div>
      </div>
      <dl className="plan-essential-facts">
        {plan.technical?.networks && (
          <div>
            <dt>{es ? "Redes del plan" : "Plan networks"}</dt>
            <dd>
              <details>
                <summary>
                  {es
                    ? "Ver operadores y países"
                    : "View operators and countries"}
                </summary>
                {plan.technical.networks}
              </details>
            </dd>
          </div>
        )}
        <div>
          <dt>
            <RadioTower size={16} aria-hidden="true" />
            {es ? "Red" : "Network"}
          </dt>
          <dd>{details?.technologies.join(" / ") || c.pending}</dd>
        </div>
        <div>
          <dt>
            <Wifi size={16} aria-hidden="true" />
            {destination.type === "region"
              ? c.coverage
              : es
                ? "Operadores"
                : "Operators"}
          </dt>
          <dd>
            {destination.type === "region"
              ? details
                ? `${details.coverage.length} ${es ? "países y territorios" : "countries and territories"}`
                : c.pending
              : operators.join(", ") || c.pending}
          </dd>
        </div>
        <div>
          <dt>
            <Clock3 size={16} aria-hidden="true" />
            {es ? "Inicio de vigencia" : "Validity starts"}
          </dt>
          <dd>{activation}</dd>
        </div>
      </dl>
      {details && (
        <PlanNetworkDetails
          locale={locale}
          details={details}
          regional={destination.type === "region"}
          view="summary"
        />
      )}
      {details?.fairUse && (
        <p className="plan-fair-use">
          <Gauge size={17} aria-hidden="true" />
          {es
            ? `El proveedor indica ${details.fairUse}. Las condiciones de aplicación están pendientes de confirmar.`
            : `The provider lists ${details.fairUse}. The conditions for applying it still need confirmation.`}
        </p>
      )}
      <CompatibilityChecker locale={locale} />
      <footer className="selected-plan-footer">
        <AddToCart
          locale={locale}
          destination={destination.slug}
          planId={plan.id}
        />
        <p>
          {es
            ? "Una eSIM por dispositivo. Puedes añadir más en tu carrito."
            : "One eSIM per device. You can add more in your cart."}
        </p>
      </footer>
      <details className="plan-technical-details">
        <summary>
          <Settings2 size={16} aria-hidden="true" />
          {es
            ? "Detalles técnicos y condiciones"
            : "Technical details and conditions"}
        </summary>
        <PlanInformation
          locale={locale}
          destination={destination}
          plan={plan}
        />
        {plan.technical && (
          <dl>
            <dt>{es ? "Variante / salida IP" : "Variant / IP exit"}</dt>
            <dd>
              {plan.technical.variant} / {plan.technical.ipExit || "—"}
            </dd>
            <dt>{es ? "Activación" : "Activation"}</dt>
            <dd>
              {plan.technical.activation === "First Network Connection"
                ? es
                  ? "Se activa al conectarse en destino"
                  : "Activates when connected at destination"
                : plan.technical.activation}
            </dd>
            <dt>{es ? "Notas" : "Notes"}</dt>
            <dd>{plan.technical.notes}</dd>
          </dl>
        )}
      </details>
    </section>
  );
}
