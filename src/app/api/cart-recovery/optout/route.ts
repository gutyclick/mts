import { validRecoveryToken } from "@/lib/cart-recovery/model";
import { optoutHandlers } from "@/lib/email-optout";
export const runtime = "nodejs";
export const { GET, POST } = optoutHandlers({
  parameter: "cart",
  rpc: "cart_recovery_optout",
  argument: "p_id",
  valid: (id, token, secret) => validRecoveryToken(id, "optout", token, secret),
  copy: {
    es: {
      title: "Avisos de carrito",
      question:
        "¿Quieres dejar de recibir avisos de compras sin terminar? Seguirás recibiendo los correos de tus compras.",
      done: "No te enviaremos más avisos de carrito.",
    },
    en: {
      title: "Cart reminders",
      question:
        "Do you want to stop receiving reminders about unfinished purchases? You will still receive emails about your purchases.",
      done: "We will not send you any more cart reminders.",
    },
  },
});
