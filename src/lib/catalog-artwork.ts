import images from "../data/destination-images.json" with { type: "json" };
import type { Destination } from "./catalog.ts";

/** Local brand artwork overrides stale database images without changing SKU identity. */
export function withDestinationArtwork(destination: Destination): Destination {
  if (destination.type !== "region") return destination;
  const image = (images as Record<string, string>)[destination.slug];
  return image ? { ...destination, image, artworkKind: "banner" } : destination;
}
