import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "apps/mobile/**",
    ".next/**",
    "out/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    // Local credentials/tool state and generated audit fixtures are not application source.
    ".supabase/**",
    ".vercel/**",
    "private-data/**",
  ]),
]);
