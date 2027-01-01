import type { Metadata } from "next";
import { MetaEventBridge } from "@/components/analytics/meta-event-bridge";
export const metadata: Metadata = {
  title: "MyTripSIM measurement",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function MetaEvents() {
  return <MetaEventBridge />;
}
