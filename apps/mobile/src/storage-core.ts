export interface SecureStoreAdapter {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

// Large Supabase sessions are split into bounded encrypted values. The manifest
// is written last so an interrupted write does not replace a valid session.
type Manifest = { generation: string; count: number };
export function createSecureStorage(SecureStore: SecureStoreAdapter) {
  async function manifest(key: string): Promise<Manifest | null> {
    const raw = await SecureStore.getItemAsync(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Manifest;
    if (
      !/^[a-z0-9-]+$/.test(value.generation) ||
      !Number.isInteger(value.count) ||
      value.count < 1 ||
      value.count > 256
    )
      throw new Error("Invalid session storage");
    return value;
  }
  function chunkKey(key: string, value: Manifest, index: number) {
    return `${key}.${value.generation}.${index}`;
  }
  async function clear(key: string, value: Manifest | null) {
    if (value)
      await Promise.all(
        Array.from({ length: value.count }, (_, index) =>
          SecureStore.deleteItemAsync(chunkKey(key, value, index)),
        ),
      );
  }
  return {
    async getItem(key: string) {
      const value = await manifest(key);
      if (!value) return null;
      const parts = await Promise.all(
        Array.from({ length: value.count }, (_, index) =>
          SecureStore.getItemAsync(chunkKey(key, value, index)),
        ),
      );
      return parts.some((part) => part === null) ? null : parts.join("");
    },
    async setItem(key: string, text: string) {
      const old = await manifest(key);
      const characters = Array.from(text);
      const value = {
        generation: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        count: Math.max(1, Math.ceil(characters.length / 400)),
      };
      if (value.count > 256) throw new Error("Session exceeds storage limit");
      try {
        for (let index = 0; index < value.count; index++)
          await SecureStore.setItemAsync(
            chunkKey(key, value, index),
            characters.slice(index * 400, (index + 1) * 400).join(""),
          );
        await SecureStore.setItemAsync(key, JSON.stringify(value));
      } catch (error) {
        await clear(key, value).catch(() => {});
        throw error;
      }
      await clear(key, old).catch(() => {});
    },
    async removeItem(key: string) {
      const value = await manifest(key);
      await SecureStore.deleteItemAsync(key);
      await clear(key, value);
    },
  };
}
