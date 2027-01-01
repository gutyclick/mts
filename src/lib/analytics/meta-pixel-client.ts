"use client";
import { browserStatsBlocked } from "./client";
import { relayMetaEvent } from "./meta-capi-client";
import {
  metaPixelId,
  metaPreferenceKey,
  metaPreference,
  metaPublicPage,
  metaBridgePath,
  validMetaConversion,
  type MetaConversion,
} from "./meta-pixel";
type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};
type MetaWindow = Window & {
  fbq?: Fbq;
  _fbq?: Fbq;
  mtsMetaInitialized?: boolean;
  mtsMetaPage?: string;
  mtsMetaView?: string;
};
export function metaAllowed() {
  if (typeof window === "undefined" || browserStatsBlocked()) return false;
  try {
    return metaPreference(localStorage.getItem(metaPreferenceKey)) === "yes";
  } catch {
    return false;
  }
}
function pixel(bridge = false) {
  if (
    !metaAllowed() ||
    (!metaPublicPage(location.pathname) &&
      !(bridge && location.pathname === metaBridgePath))
  )
    return null;
  const w = window as MetaWindow;
  if (!w.fbq) {
    const q: Fbq = Object.assign(
      (...args: unknown[]) => {
        if (q.callMethod) q.callMethod(...args);
        else q.queue.push(args);
      },
      { queue: [] as unknown[][], loaded: true, version: "2.0" },
    );
    q.push = q;
    w.fbq = q;
    w._fbq ??= q;
  }
  const fbq = w.fbq;
  fbq("consent", "grant");
  if (!w.mtsMetaInitialized) {
    fbq("set", "autoConfig", false, metaPixelId);
    fbq("init", metaPixelId);
    w.mtsMetaInitialized = true;
  }
  if (!document.getElementById("mts-meta-pixel")) {
    const script = document.createElement("script");
    script.id = "mts-meta-pixel";
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  }
  return fbq;
}
export function suspendMetaPixel(clear = false) {
  (window as MetaWindow).fbq?.("consent", "revoke");
  if (!clear) return;
  const w = window as MetaWindow;
  delete w.mtsMetaPage;
  delete w.mtsMetaView;
  for (const name of ["_fbp", "_fbc"])
    for (const domain of [
      "",
      location.hostname,
      ...(location.hostname.endsWith("mytripsim.com")
        ? ["mytripsim.com", ".mytripsim.com"]
        : []),
    ]) {
      document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ""}`;
    }
}
export function metaPageView() {
  const fbq = pixel();
  if (!fbq) return;
  const w = window as MetaWindow;
  if (w.mtsMetaPage === location.pathname) return;
  w.mtsMetaPage = location.pathname;
  delete w.mtsMetaView;
  fbq(
    "trackSingle",
    metaPixelId,
    "PageView",
    {},
    { eventID: crypto.randomUUID() },
  );
}
const productValues = new Map<string, number>();
export function metaProductEvent(
  name: "ViewContent" | "AddToCart",
  planId: string,
  value: number | undefined,
  quantity = 1,
) {
  if (
    !/^[A-Za-z0-9_.-]{1,200}$/.test(planId) ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 10
  )
    return;
  if (Number.isSafeInteger(value) && value! > 0)
    productValues.set(planId, value!);
  const price = value ?? productValues.get(planId);
  metaPageView();
  const fbq = pixel();
  if (!fbq) return;
  const w = window as MetaWindow,
    key = location.pathname + ":" + planId;
  if (name === "ViewContent" && w.mtsMetaView === key) return;
  if (name === "ViewContent") w.mtsMetaView = key;
  const data = {
    content_ids: [planId],
    content_type: "product",
    num_items: quantity,
    ...(Number.isSafeInteger(price) && price! > 0
      ? { value: (price! * quantity) / 100, currency: "USD" }
      : {}),
  };
  const eventID = crypto.randomUUID();
  fbq("trackSingle", metaPixelId, name, data, { eventID });
  relayMetaEvent({ name, event_id: eventID, path: location.pathname, data });
}
const conversionSeen = new Set<string>();
export function metaConversion(value: MetaConversion) {
  if (!validMetaConversion(value) || conversionSeen.has(value.event_id))
    return false;
  const fbq = pixel(true);
  if (!fbq) return false;
  let receipts: string[] = [];
  if (value.name === "Purchase") {
    try {
      const raw = JSON.parse(
        localStorage.getItem("mts_meta_purchases_v1") ?? "[]",
      );
      receipts = Array.isArray(raw)
        ? raw
            .filter(
              (s): s is string =>
                typeof s === "string" && /^[a-f0-9]{64}$/.test(s),
            )
            .slice(-99)
        : [];
      if (receipts.includes(value.event_id)) return true;
    } catch {
      /* Memory deduplication still applies. */
    }
  }
  const { name, event_id, ...data } = value;
  fbq(
    "trackSingle",
    metaPixelId,
    name,
    { ...data, ...(value.content_ids ? { content_type: "product" } : {}) },
    { eventID: event_id },
  );
  if (name === "InitiateCheckout" && value.content_ids)
    relayMetaEvent({
      name,
      event_id,
      path: metaBridgePath,
      data: { ...data, content_type: "product" },
    });
  conversionSeen.add(event_id);
  if (name === "Purchase")
    try {
      localStorage.setItem(
        "mts_meta_purchases_v1",
        JSON.stringify([...receipts, event_id]),
      );
    } catch {
      /* No personal/order identifiers are stored. */
    }
  return true;
}
