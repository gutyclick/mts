export const mobileHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  Vary: "Authorization",
};

export async function verifyMobileIdentity(
  request: Request,
  verify: (token: string) => Promise<{ id: string } | null>,
) {
  const match = /^Bearer ([^\s]{1,8192})$/i.exec(
    request.headers.get("authorization") ?? "",
  );
  return match ? verify(match[1]) : null;
}
