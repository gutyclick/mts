import test from "node:test";
import assert from "node:assert/strict";
import { createSecureStorage } from "../apps/mobile/src/storage-core.ts";

function fixture() {
  const values = new Map();
  let fail = false;
  const adapter = {
    async getItemAsync(key) {
      return values.get(key) ?? null;
    },
    async setItemAsync(key, value) {
      if (fail && key === "session") throw new Error("write interrupted");
      assert.ok(Buffer.byteLength(value, "utf8") < 2048);
      values.set(key, value);
    },
    async deleteItemAsync(key) {
      values.delete(key);
    },
  };
  return {
    values,
    storage: createSecureStorage(adapter),
    failCommit() {
      fail = true;
    },
  };
}
test("large Unicode sessions survive chunking and sign out removes every value", async () => {
  const { values, storage } = fixture();
  const session = JSON.stringify({
    token: "x".repeat(8000),
    name: "🌎".repeat(450),
  });
  await storage.setItem("session", session);
  assert.equal(await storage.getItem("session"), session);
  assert.ok(values.size > 2);
  await storage.removeItem("session");
  assert.equal(await storage.getItem("session"), null);
  assert.equal(values.size, 0);
});
test("interrupted commit preserves old session and removes new orphan chunks", async () => {
  const state = fixture();
  await state.storage.setItem("session", "old-token");
  const old = new Map(state.values);
  state.failCommit();
  await assert.rejects(
    state.storage.setItem("session", "new-token".repeat(900)),
    /interrupted/,
  );
  assert.equal(await state.storage.getItem("session"), "old-token");
  assert.deepEqual(state.values, old);
});
test("refresh replaces old chunks and missing chunks never yield a partial session", async () => {
  const { values, storage } = fixture();
  await storage.setItem("session", "a".repeat(8000));
  await storage.setItem("session", "new-token");
  assert.equal(values.size, 2);
  const manifest = JSON.parse(values.get("session"));
  values.delete(`session.${manifest.generation}.0`);
  assert.equal(await storage.getItem("session"), null);
});
