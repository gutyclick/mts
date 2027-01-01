export const metaPixelId = "1787726812346482";
export const metaPreferenceKey = "mts_meta_ads_consent_v1";
export const metaConsentEvent = "mts:meta-consent";
export const metaBridgePath = "/meta-pixel/events";
export type MetaPurchase = {
  event_id: string;
  value: number;
  currency: string;
};
export type MetaConversion = {
  name: "Purchase" | "InitiateCheckout";
  event_id: string;
  value: number;
  currency: string;
  num_items?: number;
  content_ids?: string[];
};
export function metaPreference(
  raw: string | null,
  now = Date.now(),
): "yes" | "no" | null {
  try {
    const v = JSON.parse(raw ?? "null");
    return v &&
      (v.choice === "yes" || v.choice === "no") &&
      Number.isSafeInteger(v.expires) &&
      v.expires > now &&
      v.expires <= now + 180 * 86400000
      ? v.choice
      : null;
  } catch {
    return null;
  }
}
export function metaPublicPage(path: string) {
  return (
    /^\/(es|en)(?:\/(?:esim\/[a-z0-9-]+|plan\/[a-z0-9-]+\/[a-zA-Z0-9_.-]+|destinos|destinations|como-funciona|how-it-works|compatibilidad|compatibility|preguntas-frecuentes(?:\/[a-z0-9-]+)?|faq(?:\/[a-z0-9-]+)?|(?:guias|guides)(?:\/[a-z0-9-]+)?|simcoins))?\/?$/.test(
      path,
    ) && !/^\/(es|en)\/esim\/access\/?$/.test(path)
  );
}
export function validMetaConversion(value: unknown): value is MetaConversion {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const allowed = [
    "name",
    "event_id",
    "value",
    "currency",
    "num_items",
    "content_ids",
  ];
  return (
    Object.keys(v).every((k) => allowed.includes(k)) &&
    ["Purchase", "InitiateCheckout"].includes(String(v.name)) &&
    typeof v.event_id === "string" &&
    (/^[a-f0-9]{64}$/.test(v.event_id) ||
      (v.name === "InitiateCheckout" && /^[a-f0-9-]{36}$/.test(v.event_id))) &&
    typeof v.value === "number" &&
    Number.isFinite(v.value) &&
    v.value > 0 &&
    v.value <= 1000000 &&
    typeof v.currency === "string" &&
    /^[A-Z]{3}$/.test(v.currency) &&
    (v.num_items === undefined ||
      (Number.isSafeInteger(v.num_items) &&
        Number(v.num_items) > 0 &&
        Number(v.num_items) <= 200)) &&
    (v.content_ids === undefined ||
      (Array.isArray(v.content_ids) &&
        v.content_ids.length <= 20 &&
        v.content_ids.every(
          (id) => typeof id === "string" && /^[A-Za-z0-9_.-]{1,200}$/.test(id),
        )))
  );
}
