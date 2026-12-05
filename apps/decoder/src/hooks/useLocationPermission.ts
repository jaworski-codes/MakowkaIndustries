import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

export function useLocationPermission(): boolean {
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => {
        if (!cancelled) setGranted(status === 'granted');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return granted;
}
