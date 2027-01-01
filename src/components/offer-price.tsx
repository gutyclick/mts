"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Plan } from "@/lib/plan-utils";
import type { Locale } from "@/lib/i18n";
import { Price } from "./price";

export function OfferPrice({
  plan,
  locale,
  quantity = 1,
}: {
  plan: Plan;
  locale: Locale;
  quantity?: number;
}) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const end = plan.offerEndsAt ? Date.parse(plan.offerEndsAt) : null;
  useEffect(() => {
    if (!end) return;
    let refreshed = false;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= end && !refreshed) {
        refreshed = true;
        router.refresh();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [end, router]);
  const active = plan.onSale && (end === null || now === null || now < end);
  const remaining =
    end && now !== null ? Math.max(0, Math.ceil((end - now) / 1000)) : null;
  const deadline = end
    ? new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "America/Panama",
      }).format(new Date(end - 1))
    : "";
  return (
    <span className="offer-price">
      {active && plan.regularPriceCents && (
        <del>
          <Price
            cents={plan.regularPriceCents}
            quantity={quantity}
            locale={locale}
          />
        </del>
      )}{" "}
      <Price
        cents={
          (!active && plan.onSale
            ? plan.regularPriceCents
            : plan.retailPriceCents) ?? 0
        }
        quantity={quantity}
        locale={locale}
      />
      {active && (
        <small
          style={{ display: "block", fontSize: ".75rem", fontWeight: 500 }}
        >
          {end
            ? `${locale === "es" ? "Oferta hasta" : "Offer until"} ${deadline}`
            : locale === "es"
              ? "Precio especial permanente"
              : "Ongoing special price"}
          {remaining !== null && remaining > 0 && (
            <span aria-hidden="true">
              {" "}
              · {Math.floor(remaining / 86400)}d{" "}
              {String(Math.floor((remaining % 86400) / 3600)).padStart(2, "0")}:
              {String(Math.floor((remaining % 3600) / 60)).padStart(2, "0")}:
              {String(remaining % 60).padStart(2, "0")}
            </span>
          )}
        </small>
      )}
    </span>
  );
}
