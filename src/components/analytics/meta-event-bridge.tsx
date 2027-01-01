"use client";
import { useEffect } from "react";
import {
  metaConversion,
  suspendMetaPixel,
  metaAllowed,
} from "@/lib/analytics/meta-pixel-client";
import { validMetaConversion } from "@/lib/analytics/meta-pixel";
export function MetaEventBridge() {
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.source !== parent ||
        event.data?.type !== "mts-meta-conversion" ||
        !validMetaConversion(event.data.event)
      )
        return;
      metaConversion(event.data.event);
    };
    const consent = () => {
      if (!metaAllowed()) suspendMetaPixel(true);
    };
    window.addEventListener("message", receive);
    window.addEventListener("storage", consent);
    parent.postMessage("mts-meta-bridge-ready", location.origin);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("storage", consent);
      suspendMetaPixel();
    };
  }, []);
  return null;
}
