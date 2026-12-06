// Small key/value store for the login token. Uses the device's secure storage
// when the native module is present in the installed build, and falls back to
// memory (session only) otherwise, so an update never crashes an older build.

let SecureStore: any = null;
try {
  SecureStore = require('expo-secure-store');
} catch {
  SecureStore = null;
}
const memory = new Map<string, string>();

export async function getItem(key: string): Promise<string | null> {
  try {
    if (SecureStore?.getItemAsync) return await SecureStore.getItemAsync(key);
  } catch {}
  return memory.get(key) ?? null;
}

export async function setItem(key: string, value: string): Promise<void> {
  memory.set(key, value);
  try {
    if (SecureStore?.setItemAsync) await SecureStore.setItemAsync(key, value);
  } catch {}
}

export async function removeItem(key: string): Promise<void> {
  memory.delete(key);
  try {
    if (SecureStore?.deleteItemAsync) await SecureStore.deleteItemAsync(key);
  } catch {}
}
