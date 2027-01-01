import type { MetadataRoute } from "next";
import { getDestinations } from "@/lib/catalog-server";
import { locales, pathFor, faqTopicPath, type PageKey } from "@/lib/i18n";
import { faqTopicSegments, type FAQTopic } from "@/lib/faq-topics";
import { guideKeys, guidePath } from "@/lib/guide-routes";
import { experiencePath } from "@/lib/experience-routes";
import { getSimcoinsPublicProgram } from "@/lib/simcoins/server";
import { siteUrl } from "@/lib/seo";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const destinations = await getDestinations();
  const simcoinsPublic = (await getSimcoinsPublicProgram()).publicEnabled;
  const entries: { page?: PageKey; slug?: string }[] = [
    {},
    ...(["destinations", "how", "compatibility", "faq"] as PageKey[]).map(
      (page) => ({ page }),
    ),
    ...destinations.map(({ slug }) => ({ slug })),
  ];
  return [
    ...(simcoinsPublic ? locales : []).map((locale) => ({
      url: `${siteUrl}/${locale}/simcoins`,
      alternates: {
        languages: {
          en: `${siteUrl}/en/simcoins`,
          es: `${siteUrl}/es/simcoins`,
          "x-default": `${siteUrl}/en/simcoins`,
        },
      },
    })),
    ...locales.map((locale) => ({
      url: `${siteUrl}${experiencePath(locale, "install")}`,
      alternates: {
        languages: {
          en: `${siteUrl}${experiencePath("en", "install")}`,
          es: `${siteUrl}${experiencePath("es", "install")}`,
          "x-default": `${siteUrl}${experiencePath("en", "install")}`,
        },
      },
    })),
    ...[undefined, ...guideKeys].flatMap((guide) =>
      locales.map((locale) => ({
        url: `${siteUrl}${guidePath(locale, guide)}`,
        alternates: {
          languages: {
            en: `${siteUrl}${guidePath("en", guide)}`,
            es: `${siteUrl}${guidePath("es", guide)}`,
            "x-default": `${siteUrl}${guidePath("en", guide)}`,
          },
        },
      })),
    ),
    ...entries.flatMap(({ page, slug }) =>
      locales.map((locale) => ({
        url: `${siteUrl}${pathFor(locale, page, slug)}`,
        alternates: {
          languages: {
            en: `${siteUrl}${pathFor("en", page, slug)}`,
            es: `${siteUrl}${pathFor("es", page, slug)}`,
            "x-default": `${siteUrl}${pathFor("en", page, slug)}`,
          },
        },
      })),
    ),
    ...(Object.keys(faqTopicSegments) as FAQTopic[]).flatMap((topic) =>
      locales.map((locale) => ({
        url: `${siteUrl}${faqTopicPath(locale, topic)}`,
        alternates: {
          languages: {
            en: `${siteUrl}${faqTopicPath("en", topic)}`,
            es: `${siteUrl}${faqTopicPath("es", topic)}`,
            "x-default": `${siteUrl}${faqTopicPath("en", topic)}`,
          },
        },
      })),
    ),
  ];
}
