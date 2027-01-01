import { readFile, writeFile } from "node:fs/promises";
// Prepare files only. Publishing SMTP/Auth templates is a separate operator step.
for (const name of ["confirmation", "recovery"]) {
  const file = new URL(`../supabase/templates/${name}.html`, import.meta.url);
  const source = await readFile(file, "utf8");
  if (source.includes("data-mobile-code")) continue;
  const marker = '<p style="font-size:13px;line-height:1.7;color:#657a96">';
  if (!source.includes(marker))
    throw new Error("Unknown authentication template layout");
  const block =
    '<p data-mobile-code style="line-height:1.7;color:#526c88">{{ if eq .Data.locale "en" }}Using the MyTripSim app? Enter this one-time code:{{ else }}¿Estás usando la app MyTripSim? Introduce este código de un solo uso:{{ end }}</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold;color:#14243c">{{ .Token }}</p>';
  await writeFile(file, source.replace(marker, block + marker));
}
console.log(
  "Prepared mobile verification codes in local email templates. No templates published and no emails sent.",
);
