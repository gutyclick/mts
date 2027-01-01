import spanish from "../data/spanish-slugs.json" with { type: "json" };
import type { Locale } from "./i18n.ts";

// Catalog, analytics and provider records keep the internal (English) slug.
// Only public Spanish URLs use these names. Never rename a published value
// without also keeping the previous address redirecting.
const toSpanish = new Map(Object.entries(spanish));
const toInternal = new Map(
  Object.entries(spanish).map(([internal, localized]) => [localized, internal]),
);

// Withdrawn from the catalog; each old address leads to the current page of its region.
const retired = new Map([
  ["europe", "europe-33-areas"],
  ["europe-30-areas", "europe-33-areas"],
  ["europe-40-areas-and-morocco", "europe-33-areas"],
  ["south-america", "south-america-6-areas"],
]);

/** Accepts either address and returns the catalog slug. */
export function internalSlug(slug: string) {
  return toInternal.get(slug) ?? slug;
}
export function localizedSlug(locale: Locale, slug: string) {
  const internal = internalSlug(slug);
  return locale === "es" ? (toSpanish.get(internal) ?? internal) : internal;
}
/** Canonical address for a destination requested with the other language's name. */
export function destinationRedirect(pathname: string) {
  const match = /^\/(es|en)\/esim\/([a-z0-9-]{1,80})\/?$/.exec(pathname);
  if (!match) return null;
  const expected = localizedSlug(
    match[1] as Locale,
    retired.get(internalSlug(match[2])) ?? match[2],
  );
  return expected === match[2] ? null : `/${match[1]}/esim/${expected}`;
}
