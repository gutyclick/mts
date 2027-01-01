"use client";
import { useEffect, useRef, useState } from "react";
import { metaAllowed } from "@/lib/analytics/meta-pixel-client";
import {
  metaBridgePath,
  metaConsentEvent,
  type MetaConversion as Conversion,
  type MetaPurchase,
} from "@/lib/analytics/meta-pixel";
export function MetaConversion({ event }: { event: Conversion | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const checkoutId = useRef("");
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const refresh = () => setAllowed(metaAllowed());
    refresh();
    window.addEventListener(metaConsentEvent, refresh);
    window.addEventListener("storage", refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener(metaConsentEvent, refresh);
      window.removeEventListener("storage", refresh);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!event || !allowed) return;
    const ready = (message: MessageEvent) => {
      if (
        message.origin === location.origin &&
        message.source === frame.current?.contentWindow &&
        message.data === "mts-meta-bridge-ready"
      )
        frame.current?.contentWindow?.postMessage(
          {
            type: "mts-meta-conversion",
            event:
              event.name === "InitiateCheckout"
                ? {
                    ...event,
                    event_id:
                      checkoutId.current ||
                      (checkoutId.current = crypto.randomUUID()),
                  }
                : event,
          },
          location.origin,
        );
    };
    window.addEventListener("message", ready);
    return () => window.removeEventListener("message", ready);
  }, [event, allowed]);
  return allowed && event ? (
    <iframe
      key={event.event_id}
      ref={frame}
      src={metaBridgePath}
      title="Advertising measurement"
      referrerPolicy="no-referrer"
      hidden
      aria-hidden="true"
      tabIndex={-1}
    />
  ) : null;
}
export function MetaPurchaseEvent({
  purchase,
}: {
  purchase: MetaPurchase | null;
}) {
  return (
    <MetaConversion
      event={purchase ? { name: "Purchase", ...purchase } : null}
    />
  );
}
export function MetaCheckoutEvent({
  value,
  ids,
  quantity,
}: {
  value: number | null;
  ids: string[];
  quantity: number;
}) {
  return (
    <MetaConversion
      event={
        value && quantity > 0
          ? {
              name: "InitiateCheckout",
              event_id: "checkout-entry",
              value: value / 100,
              currency: "USD",
              content_ids: ids,
              num_items: quantity,
            }
          : null
      }
    />
  );
}
