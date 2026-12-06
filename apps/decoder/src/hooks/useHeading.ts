import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

export function useHeading(enabled: boolean): number | null {
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    Location.watchHeadingAsync(({ trueHeading, magHeading }) => {
      if (cancelled) return;
      const value = trueHeading >= 0 ? trueHeading : magHeading;
      setHeading(Math.round(value));
    })
      .then((sub) => {
        if (cancelled) sub.remove();
        else subscription = sub;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled]);

  return enabled ? heading : null;
}
