import { mobileJson } from "@/lib/mobile/server";
import { mobileCart } from "@/lib/mobile/commerce";
export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (text.length > 16000) return mobileJson({ error: "invalid_cart" }, 413);
    return mobileJson(await mobileCart(JSON.parse(text)));
  } catch {
    return mobileJson({ error: "cart_unavailable" }, 409);
  }
}
