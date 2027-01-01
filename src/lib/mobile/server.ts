import "server-only";
import { createClient } from "@supabase/supabase-js";
import { catalogConfig } from "../supabase/catalog-api";
import { mobileHeaders, verifyMobileIdentity } from "./auth";

export function mobileJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: mobileHeaders });
}

export async function mobileSession(request: Request) {
  const config = catalogConfig(process.env);
  if (!config) throw new Error("Mobile account service unavailable");
  let accessToken = "";
  let email: string | undefined;
  let emailConfirmed = false;
  const verifier = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const user = await verifyMobileIdentity(request, async (token) => {
    const { data, error } = await verifier.auth.getUser(token);
    if (error && error.status && error.status >= 500)
      throw new Error("Account service unavailable");
    if (error || !data.user) return null;
    accessToken = token;
    email = data.user.email;
    emailConfirmed = Boolean(data.user.email_confirmed_at);
    return { id: data.user.id };
  });
  if (!user) return null;
  // Publishable key + the verified user's JWT: queries retain RLS protections.
  const client = createClient(config.url, config.key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { client, user: { ...user, email, emailConfirmed } };
}
