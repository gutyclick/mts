import { parseDestinationRow, parsePlanRow } from "./catalog-schema.ts";
import { z } from "zod";

type Config = { url: string; key: string };
export function catalogConfig(
  env: Record<string, string | undefined>,
): Config | null {
  if (!env.SUPABASE_URL && !env.SUPABASE_PUBLISHABLE_KEY) return null;
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY)
    throw new Error("Supabase catalog configuration is incomplete");
  const url = new URL(env.SUPABASE_URL);
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname)
    )
  )
    throw new Error("Supabase requires HTTPS outside local development");
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error("Use the Supabase project base URL");
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (!key.startsWith("sb_publishable_"))
    throw new Error(
      "The public catalog requires a Supabase publishable key, not a secret key",
    );
  return { url: url.origin, key };
}

export function createCatalogAPI(
  config: Config,
  request: typeof fetch = fetch,
) {
  async function rows(table: string, query: Record<string, string>) {
    const result: Record<string, unknown>[] = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const url = new URL(`/rest/v1/${table}`, config.url);
      for (const [key, value] of Object.entries({
        ...query,
        offset: String(offset),
        limit: String(pageSize),
      }))
        url.searchParams.set(key, value);
      let response: Response;
      try {
        response = await request(url, {
          headers: { apikey: config.key, Accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
      } catch {
        // Avoid leaking request headers, URLs or upstream details in logs/UI.
        throw new Error("Supabase catalog is temporarily unavailable");
      }
      if (!response.ok) throw new Error("Supabase catalog request failed");
      let page: unknown;
      try {
        page = await response.json();
      } catch {
        throw new Error("Supabase returned an invalid catalog response");
      }
      if (
        !Array.isArray(page) ||
        page.some((r) => !r || typeof r !== "object" || Array.isArray(r))
      )
        throw new Error("Supabase returned an invalid catalog response");
      result.push(...page);
      if (page.length < pageSize) return result;
      if (offset >= 100000)
        throw new Error("Supabase catalog exceeded the safety limit");
    }
  }
  return {
    async merchandising() {
      const [planRows, destinationRows, availableRows] = await Promise.all([
        rows("catalog_plan_merchandising", {
          select:
            "plan_id,visibility,commercial_category,recommendation_eligible,incident_block,main_priority",
          order: "plan_id.asc",
        }),
        rows("catalog_destination_merchandising_public", {
          select: "destination_slug,approved_modalities,approval_verified",
          order: "destination_slug.asc",
        }),
        rows("catalog_available_plan_ids", { select: "id", order: "id.asc" }),
      ]);
      return {
        overrides: z
          .array(
            z.object({
              plan_id: z.string(),
              visibility: z.enum(["auto", "show", "hide"]),
              commercial_category: z
                .enum(["basic", "essential", "plus", "max"])
                .nullable(),
              recommendation_eligible: z.boolean(),
              incident_block: z.boolean(),
              main_priority: z.number().int().min(1).max(100).nullable(),
            }),
          )
          .parse(planRows),
        destinations: z
          .array(
            z.object({
              destination_slug: z.string(),
              approved_modalities: z.array(z.string()).max(3),
              approval_verified: z.boolean(),
            }),
          )
          .parse(destinationRows),
        availableIds: z
          .array(z.object({ id: z.string() }))
          .parse(availableRows)
          .map((r) => r.id),
      };
    },
    async destinations() {
      const data = await rows("published_catalog_destinations", {
        select:
          "slug,name,code,type,aliases,image,artwork_kind,plan_count,data_min_gb,data_max_gb",
        order: "slug.asc",
      });
      try {
        return data.map(parseDestinationRow);
      } catch {
        throw new Error("Supabase destination data is invalid");
      }
    },
    /** Every published plan in one pass, for lists that show a price per destination. */
    async allPlans() {
      const data = await rows("catalog_effective_plans", {
        select:
          "id,name,allowance,data_gb,days,kind,coverage_code,details,retail_price_cents,destination_slug",
        is_published: "eq.true",
        order: "id.asc",
      });
      return data.flatMap((row) => {
        try {
          return [
            { slug: String(row.destination_slug), plan: parsePlanRow(row) },
          ];
        } catch {
          // One bad row only costs that destination its price, never the whole list.
          return [];
        }
      });
    },
    async plans(slug: string) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
        throw new Error("Invalid destination slug");
      const data = await rows("catalog_effective_plans", {
        select:
          "id,name,allowance,data_gb,days,kind,coverage_code,details,retail_price_cents",
        destination_slug: `eq.${slug}`,
        is_published: "eq.true",
        order: "data_gb.asc,days.asc,id.asc",
      });
      try {
        return data.map(parsePlanRow);
      } catch {
        throw new Error("Supabase plan data is invalid");
      }
    },
  };
}
