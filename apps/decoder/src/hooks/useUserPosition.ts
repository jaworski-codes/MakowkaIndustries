import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import type { LngLat } from '@maplibre/maplibre-react-native';

export type UserPosition = {
  granted: boolean;
  lngLat: LngLat | null;
};

export function useUserPosition(): UserPosition {
  const [state, setState] = useState<UserPosition>({ granted: false, lngLat: null });

  useEffect(() => {
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled || status !== 'granted') return;
      setState((prev) => ({ ...prev, granted: true }));
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 20 },
        ({ coords }) => {
          if (!cancelled) setState({ granted: true, lngLat: [coords.longitude, coords.latitude] });
        },
      );
      if (cancelled) subscription.remove();
    })().catch(() => {});

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  return state;
}
