import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { cartSchema } from "../cart.ts";

export const cartReminderRequest = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      consent: z.literal("cart-reminder-v1"),
      email: z.email().max(254),
      locale: z.enum(["es", "en"]),
      lines: cartSchema.min(1),
    })
    .strict(),
  z.object({ action: z.literal("cancel") }).strict(),
]);
type Purpose = "restore" | "optout";
export function recoveryToken(id: string, purpose: Purpose, secret: string) {
  return createHmac("sha256", secret)
    .update(`mts-cart-${purpose}:${id}`)
    .digest("hex");
}
export function validRecoveryToken(
  id: string,
  purpose: Purpose,
  token: string,
  secret: string,
) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  return timingSafeEqual(
    Buffer.from(token, "hex"),
    Buffer.from(recoveryToken(id, purpose, secret), "hex"),
  );
}
export type RecoveryJob = {
  id: string;
  email: string;
  locale: "es" | "en";
  lease: string;
};
export function recoveryEmail(input: {
  locale: "es" | "en";
  cartUrl: string;
  optoutUrl: string;
}) {
  const es = input.locale === "es";
  const escape = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const title = es
    ? "Tu eSIM sigue en el carrito"
    : "Your eSIM is still in your cart";
  const intro = es
    ? "Dejaste una compra sin terminar en MyTripSim. Guardamos tu selección para que continúes donde la dejaste."
    : "You left a purchase unfinished at MyTripSim. We saved your selection so you can pick up where you left off.";
  const button = es ? "Volver a mi carrito" : "Return to my cart";
  const note = es
    ? "El enlace funciona durante 7 días. Comprobaremos el precio y la disponibilidad al abrirlo; no se hace ningún cargo hasta que confirmes el pago."
    : "The link works for 7 days. We will check price and availability when you open it; nothing is charged until you confirm payment.";
  const help = es
    ? "¿Tienes dudas sobre tu teléfono o el plan? Responde a este correo."
    : "Questions about your phone or the plan? Reply to this email.";
  const footer = es
    ? "Recibes este único aviso porque lo pediste al comprar en MyTripSim, una marca de YellowCat Enterprises LLC."
    : "You are receiving this one-time reminder because you asked for it during checkout at MyTripSim, a brand of YellowCat Enterprises LLC.";
  const optout = es
    ? "No recibir más avisos de carrito"
    : "Stop cart reminders";
  const address =
    "1209 Mountain Road Pl NE, Albuquerque, NM 87110, United States";
  return {
    subject: title,
    html: `<!doctype html><html lang="${input.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body style="margin:0;background:#f2f7ff;color:#15223b;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #d9e5f5;border-radius:24px"><tr><td style="padding:30px 24px"><p style="font-size:24px;font-weight:bold;margin:0 0 28px">MyTrip<span style="color:#1269ed">Sim</span><span style="color:#ff873c">.</span></p><h1 style="font-size:27px;line-height:1.2">${title}</h1><p style="font-size:16px;line-height:1.6">${intro}</p><p style="text-align:center;margin:28px 0"><a href="${escape(input.cartUrl)}" style="display:inline-block;padding:16px 22px;background:#1269ed;color:#fff;text-decoration:none;border-radius:14px;font-size:16px;font-weight:bold">${button}</a></p><p style="font-size:15px;line-height:1.6">${note}</p><p style="font-size:15px;line-height:1.6">${help}</p><p style="font-size:12px;line-height:1.6;color:#526785">${footer}<br>${address}<br><a href="${escape(input.optoutUrl)}" style="color:#1269ed">${optout}</a></p></td></tr></table></td></tr></table></body></html>`,
    text: `MyTripSim\n${title}\n\n${intro}\n\n${button}: ${input.cartUrl}\n\n${note}\n\n${help}\n\n${footer}\n${address}\n${optout}: ${input.optoutUrl}`,
  };
}
/** Transport is injected so tests never contact anyone. */
export async function sendRecovery(
  job: RecoveryJob,
  options: {
    apiKey: string;
    secret: string;
    checkoutPath: string;
    send: (url: string, init: RequestInit) => Promise<Response>;
  },
): Promise<{ outcome: "sent" | "retry" | "review"; emailId?: string }> {
  const site = "https://www.mytripsim.com";
  const optoutUrl = `${site}/api/cart-recovery/optout?cart=${job.id}&token=${recoveryToken(job.id, "optout", options.secret)}&lang=${job.locale}`;
  // The fragment never reaches server logs, analytics or advertising referrers.
  const cartUrl = `${site}${options.checkoutPath}#cart=${job.id}.${recoveryToken(job.id, "restore", options.secret)}`;
  try {
    const response = await options.send("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `mts-cart-v1-${job.id}`,
      },
      body: JSON.stringify({
        from: "MyTripSim <hello@mytripsim.com>",
        to: [job.email],
        reply_to: "hello@mytripsim.com",
        headers: {
          "List-Unsubscribe": `<${optoutUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        ...recoveryEmail({ locale: job.locale, cartUrl, optoutUrl }),
      }),
    });
    if (response.ok) {
      const body = (await response.json()) as { id?: unknown };
      return typeof body.id === "string"
        ? { outcome: "sent", emailId: body.id }
        : { outcome: "retry" };
    }
    return {
      outcome:
        response.status >= 500 || [408, 409, 429].includes(response.status)
          ? "retry"
          : "review",
    };
  } catch {
    return { outcome: "retry" };
  }
}
