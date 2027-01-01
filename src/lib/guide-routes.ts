import type { Locale } from "./i18n.ts";

export const guideSegments = { en: "guides", es: "guias" } as const;
export const guideTopics = {
  data: { en: "how-much-data-do-i-need", es: "cuantos-gb-necesito" },
  japan: { en: "best-esim-for-japan", es: "que-esim-comprar-para-japon" },
  usa: {
    en: "best-esim-for-united-states",
    es: "que-esim-comprar-para-estados-unidos",
  },
  europe: { en: "best-esim-for-europe", es: "que-esim-comprar-para-europa" },
} as const;
export type GuideKey = keyof typeof guideTopics;
export const guideKeys = Object.keys(guideTopics) as GuideKey[];

/** Recognizes either language's address so the language switcher keeps the same guide. */
export function guideFromSegment(segment: string | undefined) {
  return guideKeys.find((key) =>
    Object.values(guideTopics[key]).some((value) => value === segment),
  );
}
export function guidePath(locale: Locale, key?: GuideKey) {
  return `/${locale}/${guideSegments[locale]}${key ? `/${guideTopics[key][locale]}` : ""}`;
}
