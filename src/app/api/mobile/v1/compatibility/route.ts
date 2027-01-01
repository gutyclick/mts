import { z } from "zod";
import {
  deviceBrands,
  assessDevice,
  reviewedOn,
} from "@/lib/device-compatibility";
import { mobileJson } from "@/lib/mobile/server";
export async function GET() {
  return mobileJson({
    brands: deviceBrands.map((brand) => ({
      name: brand.name,
      models: brand.models.map((model) => ({
        name: model.name,
        documented: !!model.source,
      })),
    })),
    reviewedOn,
  });
}
export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (text.length > 3000)
      return mobileJson({ error: "invalid_request" }, 413);
    const parsed = z
      .object({
        brand: z.string().max(100),
        model: z.string().max(150),
        region: z.string().max(30),
        unlocked: z.enum(["yes", "no", "unknown"]),
        esim: z.enum(["yes", "no", "unknown"]),
      })
      .strict()
      .safeParse(JSON.parse(text));
    if (!parsed.success) return mobileJson({ error: "invalid_request" }, 400);
    const body = parsed.data;
    const brand = deviceBrands.find((item) => item.name === body.brand);
    const model = brand?.models.find((item) => item.name === body.model);
    return mobileJson({
      assessment: assessDevice(
        brand?.name ?? "",
        model,
        body.region,
        body.unlocked,
        body.esim,
      ),
      reviewedOn,
    });
  } catch {
    return mobileJson({ error: "invalid_request" }, 400);
  }
}
