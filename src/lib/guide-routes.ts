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
  china: { en: "best-esim-for-china", es: "que-esim-comprar-para-china" },
  germany: {
    en: "best-esim-for-germany",
    es: "que-esim-comprar-para-alemania",
  },
  ukIreland: {
    en: "best-esim-for-uk-and-ireland",
    es: "que-esim-comprar-para-reino-unido-e-irlanda",
  },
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
