/** Country resolved by Vercel. Client-supplied values are overwritten at its edge. */
export function requestCountry(headers: Headers) {
  const value = headers.get("x-vercel-ip-country")?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(value) && value !== "XX" ? value : null;
}
