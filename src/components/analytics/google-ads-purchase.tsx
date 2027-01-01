"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import {
  googleAdsId,
  adsConsent,
  adsPreference,
  adsPreferenceKey,
} from "@/lib/analytics/google-ads";
import { browserStatsBlocked } from "@/lib/analytics/client";
const sent = new Set<string>();
type Purchase = { transaction_id: string; value: number; currency: string };
type AdsWindow = Window & { gtag?: (...args: unknown[]) => void };
export function GoogleAdsPurchase({ purchase }: { purchase: Purchase | null }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ready || !purchase || sent.has(purchase.transaction_id)) return;
    const tag = (window as AdsWindow).gtag;
    if (!tag) return;
    let granted = false;
    try {
      granted =
        adsPreference(localStorage.getItem(adsPreferenceKey)) === "yes" &&
        !browserStatsBlocked();
    } catch {
      /* Defaults remain denied. */
    }
    tag("consent", "update", adsConsent(granted));
    const safePage = window.location.origin + window.location.pathname;
    tag("config", googleAdsId, {
      send_page_view: false,
      allow_ad_personalization_signals: false,
      allow_enhanced_conversions: false,
      page_location: safePage,
      page_referrer: "",
      page_title: "MyTripSim purchase",
    });
    tag("event", "conversion", {
      send_to: "AW-653792266/8ndyCPDLmawdEIqo4LcC",
      ...purchase,
      page_location: safePage,
      page_referrer: "",
    });
    sent.add(purchase.transaction_id);
  }, [ready, purchase]);
  return purchase ? (
    <Script
      id="mts-google-ads"
      src={`https://www.googletagmanager.com/gtag/js?id=${googleAdsId}`}
      strategy="afterInteractive"
      onReady={() => setReady(true)}
    />
  ) : null;
}
