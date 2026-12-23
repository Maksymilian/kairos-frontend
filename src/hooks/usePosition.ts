import { useCallback, useState } from 'react';
import type { LngLat } from '../lib/geo';

/** Where the user is, as far as the app knows. The position stays in memory; only a search sends it. */
export type PositionState =
  | { readonly status: 'idle' }
  | { readonly status: 'locating' }
  | { readonly status: 'located'; readonly position: LngLat; readonly source: 'device' | 'map' }
  | { readonly status: 'denied' }
  | { readonly status: 'unavailable' };

/** Asks the browser for the position when the user taps "Use my location", or after they agreed to it once. */
export function usePosition() {
  const [state, setState] = useState<PositionState>({ status: 'idle' });

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable' });
      return;
    }
    setState({ status: 'locating' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setState({ status: 'located', source: 'device', position: { longitude: coords.longitude, latitude: coords.latitude } }),
      (error) => setState({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
    );
  }, []);

  const searchAt = useCallback((position: LngLat) => setState({ status: 'located', source: 'map', position }), []);

  return { state, locate, searchAt };
}
