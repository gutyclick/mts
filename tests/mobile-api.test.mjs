import test from "node:test";
import assert from "node:assert/strict";
import { verifyMobileIdentity, mobileHeaders } from "../src/lib/mobile/auth.ts";
import { installationLinks } from "../src/lib/esim-installation.ts";

test("missing or malformed bearer credentials never invoke the verifier", async () => {
  for (const header of [null, "Basic abc", "Bearer ", "Bearer a b"]) {
    let calls = 0;
    const request = new Request("https://example.test", {
      headers: header ? { authorization: header } : {},
    });
    const result = await verifyMobileIdentity(request, async () => {
      calls++;
      return { id: "user" };
    });
    assert.equal(result, null);
    assert.equal(calls, 0);
  }
});
test("the identity comes from verified credentials, never a user_id query", async () => {
  const request = new Request("https://example.test?user_id=someone-else", {
    headers: { authorization: "Bearer signed-token" },
  });
  assert.deepEqual(
    await verifyMobileIdentity(request, async (token) => {
      assert.equal(token, "signed-token");
      return { id: "verified-owner" };
    }),
    { id: "verified-owner" },
  );
});
test("invalid sessions fail closed and private responses cannot be cached", async () => {
  const request = new Request("https://example.test", {
    headers: { authorization: "Bearer invalid" },
  });
  assert.equal(await verifyMobileIdentity(request, async () => null), null);
  await assert.rejects(() =>
    verifyMobileIdentity(request, async () => {
      throw new Error("upstream");
    }),
  );
  assert.match(mobileHeaders["Cache-Control"], /no-store/);
  assert.equal(mobileHeaders["Referrer-Policy"], "no-referrer");
});
test("installation links reuse QR payload without permitting arbitrary destinations", () => {
  const links = installationLinks("rsp.example.com", "secret-code");
  for (const [system, host] of [
    ["ios", "esimsetup.apple.com"],
    ["android", "esimsetup.android.com"],
  ]) {
    const url = new URL(links[system]);
    assert.equal(url.hostname, host);
    assert.equal(
      url.searchParams.get("carddata"),
      "LPA:1$rsp.example.com$secret-code",
    );
  }
  assert.equal(installationLinks("https://evil.test", "abc"), null);
});
