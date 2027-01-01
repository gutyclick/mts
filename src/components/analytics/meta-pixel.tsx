"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { metaConsentEvent, metaPublicPage } from "@/lib/analytics/meta-pixel";
import { syncMetaServerConsent } from "@/lib/analytics/meta-capi-client";
import {
  metaAllowed,
  metaPageView,
  suspendMetaPixel,
} from "@/lib/analytics/meta-pixel-client";
export function MetaPixel({ consent }: { consent: boolean | null }) {
  const path = usePathname();
  useEffect(() => {
    const update = () => {
      if (consent === null) {
        suspendMetaPixel();
        return;
      }
      void syncMetaServerConsent();
      if (!consent || !metaAllowed()) suspendMetaPixel(true);
      else if (metaPublicPage(path)) {
        metaPageView();
        window.dispatchEvent(new Event("mts:meta-ready"));
      } else suspendMetaPixel();
    };
    update();
    window.addEventListener("storage", update);
    window.addEventListener(metaConsentEvent, update);
    const timer = window.setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", update);
      window.removeEventListener(metaConsentEvent, update);
      suspendMetaPixel();
    };
  }, [consent, path]);
  return null;
}
