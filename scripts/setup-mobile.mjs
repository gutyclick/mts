import { readFile, writeFile, access } from "node:fs/promises";
import { networkInterfaces } from "node:os";

// Only public Supabase configuration is copied. Never copy the source env file.
const root = new URL("../", import.meta.url);
const target = new URL("apps/mobile/.env.local", root);
try {
  await access(target);
  console.log(
    "Mobile configuration already exists; preserved apps/mobile/.env.local.",
  );
} catch {
  const source = await readFile(new URL(".env.local", root), "utf8");
  function value(name) {
    const line = source
      .split(/\r?\n/)
      .find((line) => line.startsWith(`${name}=`));
    return (
      line
        ?.slice(name.length + 1)
        .trim()
        .replace(/^(["'])(.*)\1$/, "$2") ?? ""
    );
  }
  const url = value("SUPABASE_URL");
  const key = value("SUPABASE_PUBLISHABLE_KEY");
  if (!url.startsWith("https://") || !key.startsWith("sb_publishable_"))
    throw new Error(
      "Missing public Supabase configuration; no mobile file written.",
    );
  const address =
    Object.values(networkInterfaces())
      .flat()
      .find(
        (item) =>
          item?.family === "IPv4" &&
          !item.internal &&
          /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address),
      )?.address ?? "127.0.0.1";
  await writeFile(
    target,
    `EXPO_PUBLIC_API_URL=http://${address}:3100\nEXPO_PUBLIC_SUPABASE_URL=${url}\nEXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}\n`,
    { flag: "wx" },
  );
  console.log(
    "Created ignored mobile configuration with public keys only. API uses local Next.js port 3100.",
  );
}
