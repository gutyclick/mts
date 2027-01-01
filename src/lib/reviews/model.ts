import { createHmac, timingSafeEqual } from "node:crypto";

type ReviewLocale = "es" | "en";
/** Only a Trustpilot review form is accepted, so a bad setting cannot send customers elsewhere. */
export function trustpilotUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" &&
      /^(?:[a-z]{2,3}\.)?trustpilot\.com$/.test(url.hostname) &&
      url.pathname.startsWith("/evaluate/") &&
      !url.username &&
      !url.port
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function optoutToken(order: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`mts-review-optout:${order}`)
    .digest("hex");
}
export function validOptout(order: string, token: string, secret: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  return timingSafeEqual(
    Buffer.from(token, "hex"),
    Buffer.from(optoutToken(order, secret), "hex"),
  );
}
const escape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
// Neutral wording for every customer: no incentive and no request for a positive rating.
export function reviewEmail(input: {
  locale: ReviewLocale;
  reviewUrl: string;
  optoutUrl: string;
}) {
  const es = input.locale === "es";
  const title = es ? "¿Cómo te fue con tu eSIM?" : "How was your eSIM?";
  const intro = es
    ? "Gracias por viajar con MyTripSim. Nos gustaría conocer tu experiencia, sea cual sea: tu opinión sincera ayuda a otros viajeros y a nosotros a mejorar."
    : "Thank you for traveling with MyTripSim. We would like to hear about your experience, whatever it was: your honest opinion helps other travelers and helps us improve.";
  const button = es
    ? "Dejar mi opinión en Trustpilot"
    : "Leave my review on Trustpilot";
  const help = es
    ? "¿Necesitas ayuda con tu eSIM? Responde a este correo y te atendemos."
    : "Need help with your eSIM? Reply to this email and we will assist you.";
  const footer = es
    ? "Recibes este único recordatorio porque compraste una eSIM en MyTripSim, una marca de YellowCat Enterprises LLC."
    : "You are receiving this one-time reminder because you bought an eSIM from MyTripSim, a brand of YellowCat Enterprises LLC.";
  const optout = es
    ? "No recibir solicitudes de opinión"
    : "Do not send me review requests";
  const address =
    "1209 Mountain Road Pl NE, Albuquerque, NM 87110, United States";
  return {
    subject: title,
    html: `<!doctype html><html lang="${input.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body style="margin:0;background:#f2f7ff;color:#15223b;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #d9e5f5;border-radius:24px"><tr><td style="padding:30px 24px"><p style="font-size:24px;font-weight:bold;margin:0 0 28px">MyTrip<span style="color:#1269ed">Sim</span><span style="color:#ff873c">.</span></p><h1 style="font-size:27px;line-height:1.2">${title}</h1><p style="font-size:16px;line-height:1.6">${intro}</p><p style="text-align:center;margin:28px 0"><a href="${escape(input.reviewUrl)}" style="display:inline-block;padding:16px 22px;background:#1269ed;color:#fff;text-decoration:none;border-radius:14px;font-size:16px;font-weight:bold">${button}</a></p><p style="font-size:15px;line-height:1.6">${help}</p><p style="font-size:12px;line-height:1.6;color:#526785">${footer}<br>${address}<br><a href="${escape(input.optoutUrl)}" style="color:#1269ed">${optout}</a></p></td></tr></table></td></tr></table></body></html>`,
    text: `MyTripSim\n${title}\n\n${intro}\n\n${button}: ${input.reviewUrl}\n\n${help}\n\n${footer}\n${address}\n${optout}: ${input.optoutUrl}`,
  };
}
export type ReviewJob = {
  orderId: string;
  email: string;
  locale: ReviewLocale;
  state: "waiting" | "due";
  lease: string;
  esims: string[];
};
export type ReviewOutcome = {
  outcome: "unused" | "used" | "sent" | "retry" | "review";
  emailId?: string;
};
/** One step of one invitation. Transport is injected so tests never contact anyone. */
export async function processReview(
  job: ReviewJob,
  options: {
    apiKey: string;
    reviewUrl: string;
    secret: string;
    usedBytes: (esims: string[]) => Promise<number>;
    send: (url: string, init: RequestInit) => Promise<Response>;
  },
): Promise<ReviewOutcome> {
  if (job.state === "waiting") {
    if (!job.esims.length) return { outcome: "unused" };
    try {
      return {
        outcome: (await options.usedBytes(job.esims)) > 0 ? "used" : "unused",
      };
    } catch {
      return { outcome: "retry" };
    }
  }
  const optoutUrl = `https://www.mytripsim.com/api/reviews/optout?order=${job.orderId}&token=${optoutToken(job.orderId, options.secret)}&lang=${job.locale}`;
  try {
    const response = await options.send("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `mts-review-v1-${job.orderId}`,
      },
      body: JSON.stringify({
        from: "MyTripSim <hello@mytripsim.com>",
        to: [job.email],
        reply_to: "hello@mytripsim.com",
        headers: {
          "List-Unsubscribe": `<${optoutUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        ...reviewEmail({
          locale: job.locale,
          reviewUrl: options.reviewUrl,
          optoutUrl,
        }),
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
