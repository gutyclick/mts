"use client";
import { useEffect, useRef, useState } from "react";
import type { CartLine } from "@/lib/cart";
import type { Locale } from "@/lib/i18n";
import { useCart } from "./cart-provider";

const post = (url: string, body: unknown, signal?: AbortSignal) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

/** Optional, unchecked by default. Failures are silent: a reminder never affects payment. */
export function CartReminder({
  locale,
  email,
  lines,
  disabled,
}: {
  locale: Locale;
  email: string;
  lines: CartLine[];
  disabled: boolean;
}) {
  const [checked, setChecked] = useState(false);
  const saved = useRef(false);
  const address = email.trim(),
    cart = JSON.stringify(lines);
  useEffect(() => {
    if (!checked) {
      if (saved.current) {
        saved.current = false;
        post("/api/checkout/reminder", { action: "cancel" }).catch(() => {});
      }
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || cart === "[]") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      // Set before sending so a later withdrawal always reaches the server.
      saved.current = true;
      post(
        "/api/checkout/reminder",
        {
          action: "save",
          consent: "cart-reminder-v1",
          email: address,
          locale,
          lines: JSON.parse(cart),
        },
        controller.signal,
      ).catch(() => {});
    }, 1200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [checked, address, cart, locale]);
  return (
    <label className="commerce-checkbox checkout-marketing">
      <input
        type="checkbox"
        name="cartReminder"
        checked={checked}
        onChange={(event) => setChecked(event.target.checked)}
        disabled={disabled}
      />
      <span>
        {locale === "es"
          ? "Si no termino la compra, envíenme un único recordatorio por correo. (Opcional)"
          : "If I don’t finish this purchase, send me a single email reminder. (Optional)"}
      </span>
    </label>
  );
}

/** Opens the link from the reminder: adds the saved plans to this browser's cart. */
export function CartRestore({ locale }: { locale: Locale }) {
  const { restore } = useCart();
  const [failed, setFailed] = useState(false);
  const latest = useRef(restore);
  useEffect(() => {
    latest.current = restore;
  }, [restore]);
  useEffect(() => {
    const match = window.location.hash.match(
      /^#cart=([0-9a-f-]{36})\.([0-9a-f]{64})$/,
    );
    if (!match) return;
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
    post("/api/cart-recovery/restore", { id: match[1], token: match[2] })
      .then(async (response) => {
        if (!response.ok) throw Error();
        latest.current((await response.json()).lines);
      })
      .catch(() => setFailed(true));
  }, []);
  return failed ? (
    <p className="commerce-muted" role="status">
      {locale === "es"
        ? "El enlace de tu carrito ya no está disponible. Elige tu plan de nuevo cuando quieras."
        : "Your cart link is no longer available. You can choose your plan again at any time."}
    </p>
  ) : null;
}
