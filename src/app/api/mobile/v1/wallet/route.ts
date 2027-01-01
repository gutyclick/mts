import { mobileJson, mobileSession } from "@/lib/mobile/server";
import { getCustomerSimcoins } from "@/lib/simcoins/server";
export async function GET(request: Request) {
  try {
    const session = await mobileSession(request);
    if (!session) return mobileJson({ error: "unauthorized" }, 401);
    return mobileJson(await getCustomerSimcoins(session.user.id));
  } catch {
    return mobileJson({ error: "wallet_unavailable" }, 503);
  }
}
