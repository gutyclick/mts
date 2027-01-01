import { type NextRequest } from "next/server";
import { z } from "zod";
import { mobileJson, mobileSession } from "@/lib/mobile/server";
import { ticketRequest } from "@/lib/support/model";
import {
  mutateSupport,
  readSupportThread,
  supportStatus,
} from "@/lib/support/server";
export async function GET(request: NextRequest) {
  try {
    const session = await mobileSession(request);
    if (!session?.user.emailConfirmed)
      return mobileJson({ error: "unauthorized" }, 401);
    const id = z.uuid().safeParse(request.nextUrl.searchParams.get("id"));
    if (!id.success) return mobileJson({ error: "invalid_request" }, 400);
    return mobileJson(
      await readSupportThread(session.user.id, id.data, false, 1),
    );
  } catch (error) {
    return mobileJson({ error: "support_unavailable" }, supportStatus(error));
  }
}
export async function POST(request: Request) {
  try {
    const session = await mobileSession(request);
    if (!session?.user.emailConfirmed)
      return mobileJson({ error: "unauthorized" }, 401);
    const text = await request.text();
    if (text.length > 12000)
      return mobileJson({ error: "invalid_request" }, 413);
    const parsed = ticketRequest.safeParse(JSON.parse(text));
    if (!parsed.success) return mobileJson({ error: "invalid_request" }, 400);
    return mobileJson(
      await mutateSupport(session.user.id, parsed.data, false, "es"),
    );
  } catch (error) {
    return mobileJson(
      { error: "support_unavailable" },
      error instanceof SyntaxError ? 400 : supportStatus(error),
    );
  }
}
