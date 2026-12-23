import { useEffect, useState } from 'react';
import { apiResponse } from '../api/http';

const CACHE = 'oryo-avatars-v1';
const urls = new Map<string, Promise<Blob>>();

// Each avatar is downloaded once per device: kept in the Cache Storage API (the backend says "immutable").
async function avatarBlob(nicknameKey: string): Promise<Blob> {
  const url = `/web/avatars/${nicknameKey}`;
  const cache = typeof caches === 'undefined' ? undefined : await caches.open(CACHE).catch(() => undefined);
  const cached = await cache?.match(url);
  if (cached) return cached.blob();
  const response = await apiResponse({ url });
  await cache?.put(url, response.clone()).catch(() => undefined);
  return response.blob();
}

/** Returns a blob of the avatar of a nickname key; one download per key, shared by every component. */
export function loadAvatar(nicknameKey: string): Promise<Blob> {
  let blob = urls.get(nicknameKey);
  if (!blob) {
    blob = avatarBlob(nicknameKey);
    urls.set(nicknameKey, blob);
    blob.catch(() => urls.delete(nicknameKey));
  }
  return blob;
}

/** Returns an object URL of the avatar, or undefined while loading or when it can't be loaded (offline, missing). */
export function useAvatarBlob(nicknameKey: string | undefined): Blob | undefined {
  const [blob, setBlob] = useState<Blob>();
  useEffect(() => {
    if (!nicknameKey) return;
    let active = true;
    loadAvatar(nicknameKey).then(
      (loaded) => active && setBlob(loaded),
      () => active && setBlob(undefined),
    );
    return () => {
      active = false;
    };
  }, [nicknameKey]);
  return blob;
}
