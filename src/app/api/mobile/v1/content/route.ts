import { mobileJson } from "@/lib/mobile/server";
import { helpContent } from "@/lib/help-content";
import { isLegalKey, legalDocument } from "@/lib/legal";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const key = params.get("document");
  const locale = params.get("locale") === "en" ? "en" : "es";
  if (key)
    return isLegalKey(key)
      ? mobileJson(legalDocument(locale, key))
      : mobileJson({ error: "not_found" }, 404);
  return mobileJson(helpContent[locale]);
}
