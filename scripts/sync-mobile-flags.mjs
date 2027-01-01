import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
const root = new URL("../", import.meta.url);
const source = new URL("node_modules/circle-flags/flags/", root);
const target = new URL("apps/mobile/src/data/", root);
mkdirSync(target, { recursive: true });
const flags = Object.fromEntries(
  readdirSync(source)
    .filter((file) => /^[a-z]{2}\.svg$/.test(file))
    .sort()
    .map((file) => [
      file.slice(0, 2),
      readFileSync(new URL(file, source), "utf8").trim(),
    ]),
);
const destinations = JSON.parse(
  readFileSync(new URL("src/data/destinations.json", root), "utf8"),
);
const countries = destinations
  .filter((item) => item.type === "country" && flags[item.code.toLowerCase()])
  .map(({ slug, code, name }) => ({ slug, code: code.toLowerCase(), name }));
writeFileSync(
  new URL("country-flags.json", target),
  JSON.stringify(flags) + "\n",
);
writeFileSync(
  new URL("flag-destinations.json", target),
  JSON.stringify(countries) + "\n",
);
console.log(
  `Bundled ${Object.keys(flags).length} circle-flags SVGs and ${countries.length} country mappings.`,
);
