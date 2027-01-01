import "server-only";
import { NextRequest } from "next/server";
import { z } from "zod";
import { checkoutDatabase } from "./payments/checkout-server";

type Copy = { title: string; question: string; done: string };
function page(es: boolean, title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="${es ? "es" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | MyTripSim</title></head><body style="margin:0;background:#f2f7ff;color:#15223b;font-family:Arial,sans-serif"><main style="max-width:480px;margin:12vh auto;padding:30px 24px;background:#fff;border-radius:24px"><h1 style="font-size:26px">${title}</h1>${body}</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      },
    },
  );
}
/** Signed unsubscribe page. Mail scanners open links, so GET only asks; POST makes the change. */
export function optoutHandlers(options: {
  parameter: string;
  rpc: string;
  argument: string;
  valid: (id: string, token: string, secret: string) => boolean;
  copy: { es: Copy; en: Copy };
}) {
  function resolve(request: NextRequest) {
    const query = request.nextUrl.searchParams,
      es = query.get("lang") !== "en",
      id = z.uuid().safeParse(query.get(options.parameter)),
      secret = process.env.CHECKOUT_REQUEST_SECRET;
    const ok =
      !!secret &&
      id.success &&
      options.valid(id.data, query.get("token") ?? "", secret);
    return {
      es,
      id: ok ? id.data : null,
      copy: options.copy[es ? "es" : "en"],
    };
  }
  const invalid = (es: boolean) =>
    page(
      es,
      es ? "Enlace no válido" : "Invalid link",
      `<p>${es ? "Escríbenos a hello@mytripsim.com y lo resolvemos." : "Write to hello@mytripsim.com and we will help."}</p>`,
      400,
    );
  return {
    async GET(request: NextRequest) {
      const { es, id, copy } = resolve(request);
      if (!id) return invalid(es);
      return page(
        es,
        copy.title,
        `<p>${copy.question}</p><form method="post"><button style="padding:14px 20px;border:0;border-radius:14px;background:#1269ed;color:#fff;font-size:16px;font-weight:bold">${es ? "Sí, no enviar más" : "Yes, stop sending"}</button></form>`,
      );
    },
    async POST(request: NextRequest) {
      const { es, id, copy } = resolve(request);
      if (!id) return invalid(es);
      try {
        const { data, error } = await checkoutDatabase().rpc(options.rpc, {
          [options.argument]: id,
        });
        if (error || data !== true) throw Error();
      } catch {
        return page(
          es,
          es ? "Inténtalo de nuevo" : "Please try again",
          `<p>${es ? "No pudimos guardar el cambio. También puedes escribir a hello@mytripsim.com." : "We could not save the change. You can also write to hello@mytripsim.com."}</p>`,
          503,
        );
      }
      return page(es, es ? "Listo" : "Done", `<p>${copy.done}</p>`);
    },
  };
}
