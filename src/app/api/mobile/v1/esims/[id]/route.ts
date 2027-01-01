import { z } from "zod";
import { installationLinks } from "@/lib/esim-installation";
import { mobileJson, mobileSession } from "@/lib/mobile/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await mobileSession(request);
    if (!session) return mobileJson({ error: "unauthorized" }, 401);
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success)
      return mobileJson({ error: "not_found" }, 404);
    const { data, error } = await session.client
      .from("customer_esims")
      .select("id,status,smdp_address,activation_code")
      .eq("id", id)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (error) throw new Error("Profile unavailable");
    if (!data) return mobileJson({ error: "not_found" }, 404);
    return mobileJson({
      id: data.id,
      status: data.status,
      smdpAddress: data.smdp_address,
      activationCode: data.activation_code,
      installation: installationLinks(data.smdp_address, data.activation_code),
    });
  } catch {
    return mobileJson({ error: "esim_unavailable" }, 503);
  }
}
