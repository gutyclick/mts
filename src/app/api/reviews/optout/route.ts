import { optoutHandlers } from "@/lib/email-optout";
import { validOptout } from "@/lib/reviews/model";
export const runtime = "nodejs";
export const { GET, POST } = optoutHandlers({
  parameter: "order",
  rpc: "review_optout",
  argument: "p_order",
  valid: validOptout,
  copy: {
    es: {
      title: "Solicitudes de opinión",
      question:
        "¿Quieres dejar de recibir solicitudes de opinión? Seguirás recibiendo los correos de tus compras.",
      done: "No te enviaremos más solicitudes de opinión.",
    },
    en: {
      title: "Review requests",
      question:
        "Do you want to stop receiving review requests? You will still receive emails about your purchases.",
      done: "We will not send you any more review requests.",
    },
  },
});
