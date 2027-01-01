import { getLanguage } from "./locale-core";
export const apiOrigin =
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3100";
export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const accountsConfigured = Boolean(
  supabaseUrl.startsWith("https://") &&
  supabaseKey.startsWith("sb_publishable_"),
);
export class APIError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}
export async function request<T>(
  path: string,
  token?: string,
  body?: unknown,
): Promise<T> {
  if (!__DEV__ && new URL(apiOrigin).protocol !== "https:")
    throw new Error(
      "Esta compilación necesita una conexión segura con MyTripSim.",
    );
  const url = new URL(`/api/mobile/v1/${path}`, apiOrigin);
  url.searchParams.set("locale", getLanguage());
  const response = await fetch(url.toString(), {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Accept-Language": getLanguage(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(
      path === "checkout" || path === "support" ? 60000 : 20000,
    ),
  }).catch(() => {
    throw new APIError(
      "No pudimos conectar con MyTripSim. Revisa tu conexión y vuelve a intentar.",
      "network_unavailable",
    );
  });
  if (!response.ok) {
    if (response.status === 401)
      throw new Error("Tu sesión ha caducado. Vuelve a iniciar sesión.");
    const payload = await response.json().catch(() => ({}));
    const messages: Record<string, string> = {
      price_changed:
        "El precio cambió. Actualiza el carrito antes de continuar.",
      unavailable_plan:
        "Uno de los planes ya no está disponible. Revisa tu carrito.",
      payments_unavailable:
        "Las compras desde la app todavía no están habilitadas. Inténtalo más tarde.",
      checkout_expired: "Este intento de pago venció. Inicia una nueva compra.",
      verify_email: "Confirma tu correo antes de comprar.",
      cart_unavailable:
        "No pudimos actualizar los planes. Revisa el carrito y vuelve a intentar.",
      checkout_rate_limit:
        "Has iniciado varias compras. Espera un momento antes de intentarlo de nuevo.",
    };
    throw new APIError(
      messages[payload.error] ??
        "No pudimos cargar la información. Inténtalo de nuevo.",
      String(payload.error ?? "unavailable"),
    );
  }
  return response.json() as Promise<T>;
}
