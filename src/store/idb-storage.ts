import { del, get, set } from 'idb-keyval';
import type { Storage } from 'redux-persist';

/** redux-persist storage in IndexedDB, so the app's data survives reloads and offline periods. */
export const idbStorage: Storage = {
  getItem: (key: string) => get<string>(key).then((value) => value ?? null),
  setItem: (key: string, value: string) => set(key, value),
  removeItem: (key: string) => del(key),
};
