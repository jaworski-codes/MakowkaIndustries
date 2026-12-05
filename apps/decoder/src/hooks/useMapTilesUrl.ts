import { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';

const tiles = require('../../assets/map/warsaw.pmtiles');

export type MapTiles =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error' };

export function useMapTilesUrl(): MapTiles {
  const [state, setState] = useState<MapTiles>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    Asset.fromModule(tiles)
      .downloadAsync()
      .then((asset) => {
        if (cancelled) return;
        setState(asset.localUri ? { status: 'ready', url: `pmtiles://${asset.localUri}` } : { status: 'error' });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
