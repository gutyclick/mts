import { type NextRequest } from "next/server";
import { z } from "zod";
import { mobileJson, mobileSession } from "@/lib/mobile/server";
import { chatSupport } from "@/lib/support/chat-server";
import { chatRequest } from "@/lib/support/model";
import {
  conversationDetail,
  mutateConversation,
} from "@/lib/support/conversations-server";
import { conversationRequest } from "@/lib/support/conversations";
import { supportStatus } from "@/lib/support/server";
import { checkoutDatabase } from "@/lib/payments/checkout-server";
export const maxDuration = 60;
export async function GET(request: NextRequest) {
  try {
    const session = await mobileSession(request);
    if (!session?.user.emailConfirmed)
      return mobileJson({ error: "unauthorized" }, 401);
    const actor = {
      user: session.user.id,
      guest: null,
      identity: session.user.id,
    };
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      if (!z.uuid().safeParse(id).success)
        return mobileJson({ error: "invalid_request" }, 400);
      return mobileJson(await conversationDetail(actor, id));
    }
    const result = await checkoutDatabase()
      .from("support_threads")
      .select("id,subject,status,updated_at")
      .eq("user_id", session.user.id)
      .order("updated_at", { ascending: false })
      .limit(20);
    if (result.error) throw new Error("Support unavailable");
    return mobileJson({ threads: result.data });
  } catch (error) {
    return mobileJson({ error: "support_unavailable" }, supportStatus(error));
  }
}
export async function POST(request: NextRequest) {
  try {
    const session = await mobileSession(request);
    if (!session?.user.emailConfirmed)
      return mobileJson({ error: "unauthorized" }, 401);
    const text = await request.text();
    if (text.length > 12000)
      return mobileJson({ error: "invalid_request" }, 413);
    const body = JSON.parse(text);
    const actor = {
      user: session.user.id,
      guest: null,
      identity: session.user.id,
    };
    if (body.action) {
      const parsed = conversationRequest.safeParse(body);
      if (!parsed.success) return mobileJson({ error: "invalid_request" }, 400);
      return mobileJson(await mutateConversation(actor, parsed.data, request));
    }
    const parsed = chatRequest.safeParse(body);
    if (!parsed.success) return mobileJson({ error: "invalid_request" }, 400);
    return mobileJson(await chatSupport(parsed.data, request, actor));
  } catch (error) {
    return mobileJson(
      { error: "support_unavailable" },
      error instanceof SyntaxError ? 400 : supportStatus(error),
    );
  }
}
