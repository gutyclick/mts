import flags from "./data/country-flags.json" with { type: "json" };
import countries from "./data/flag-destinations.json" with { type: "json" };
export function countryFlagXml(
  slug?: string,
  name?: { es: string; en: string },
) {
  const country = slug
    ? countries.find((item) => item.slug === slug)
    : countries.find(
        (item) =>
          name && (item.name.es === name.es || item.name.en === name.en),
      );
  return country
    ? ((flags as Record<string, string>)[country.code] ?? null)
    : null;
}
