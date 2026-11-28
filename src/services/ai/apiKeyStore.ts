import * as SecureStore from 'expo-secure-store';

const KEY_NAME = 'kaydet.gemini-api-key';

export const apiKeyStore = {
  get(): Promise<string | null> {
    return SecureStore.getItemAsync(KEY_NAME);
  },
  async set(value: string): Promise<void> {
    const trimmed = value.trim();
    if (trimmed) {
      await SecureStore.setItemAsync(KEY_NAME, trimmed);
    } else {
      await SecureStore.deleteItemAsync(KEY_NAME);
    }
  },
  clear(): Promise<void> {
    return SecureStore.deleteItemAsync(KEY_NAME);
  },
};
