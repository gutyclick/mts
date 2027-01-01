import { isIP } from "node:net";
import { z } from "zod";
import { metaBridgePath, metaPublicPage } from "./meta-pixel.ts";

export const metaCapiCookie = "mts_meta_capi_v1";
export const metaCapiEventSchema = z
  .object({
    name: z.enum(["ViewContent", "AddToCart", "InitiateCheckout"]),
    event_id: z.uuid(),
    path: z.string().max(300),
    data: z
      .object({
        value: z.number().finite().positive().max(1000000).optional(),
        currency: z.literal("USD").optional(),
        content_ids: z
          .array(z.string().regex(/^[A-Za-z0-9_.-]{1,200}$/))
          .min(1)
          .max(20),
        content_type: z.literal("product").optional(),
        num_items: z.number().int().positive().max(200),
      })
      .strict(),
  })
  .strict()
  .refine(
    (v) =>
      v.name === "InitiateCheckout"
        ? v.path === metaBridgePath
        : metaPublicPage(v.path) && /\/(?:esim|plan)\//.test(v.path),
    "private_path",
  )
  .refine(
    (v) => (v.data.value === undefined) === (v.data.currency === undefined),
    "value_currency_pair",
  );

export type MetaCapiEvent = {
  event_name: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase";
  event_id: string;
  event_time: number;
  event_source_url: string;
  action_source: "website";
  user_data: Record<string, string>;
  custom_data: Record<string, unknown>;
};
export function metaCustomerData(
  headers: Headers,
  cookies: { get(name: string): { value: string } | undefined },
) {
  const ua = headers.get("user-agent") ?? "";
  if (!ua || ua.length > 1000 || /[\r\n]/.test(ua)) return null;
  const result: Record<string, string> = { client_user_agent: ua };
  // Vercel overwrites this header; do not trust arbitrary x-forwarded-for values.
  const ip = headers.get("x-vercel-forwarded-for")?.split(",")[0].trim();
  if (ip && isIP(ip)) result.client_ip_address = ip;
  for (const [cookie, field] of [
    ["_fbp", "fbp"],
    ["_fbc", "fbc"],
  ]) {
    const raw = cookies.get(cookie)?.value;
    if (
      raw &&
      raw.length <= 600 &&
      /^fb\.\d\.\d{10,16}\.[A-Za-z0-9_-]+$/.test(raw)
    )
      result[field] = raw;
  }
  return result;
}
export function metaRequestBlocked(headers: Headers) {
  return (
    headers.get("dnt") === "1" ||
    headers.get("sec-gpc") === "1" ||
    /(bot|crawler|spider|slurp|preview|HeadlessChrome)/i.test(
      headers.get("user-agent") ?? "",
    )
  );
}
export async function deliverMetaEvent(
  event: MetaCapiEvent,
  token: string,
  testCode?: string,
  send: typeof fetch = fetch,
) {
  // Tokens never enter URLs, error messages, client code, or logs.
  try {
    const response = await send(
      "https://graph.facebook.com/v25.0/1787726812346482/events",
      {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          data: [event],
          access_token: token,
          ...(testCode ? { test_event_code: testCode } : {}),
        }),
      },
    );
    const body = await response.json().catch(() => null);
    if (response.ok && body?.events_received === 1)
      return { outcome: "sent" as const };
    const code = Number(body?.error?.code);
    return {
      outcome:
        response.status === 429 ||
        response.status >= 500 ||
        body?.error?.is_transient === true ||
        [1, 2, 4, 17, 32, 613].includes(code)
          ? ("retry" as const)
          : ("dead" as const),
      error: Number.isSafeInteger(code)
        ? `meta_${code}`
        : `http_${response.status}`,
    };
  } catch {
    return { outcome: "retry" as const, error: "transport" };
  }
}
