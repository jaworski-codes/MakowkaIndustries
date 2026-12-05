import { useMemo, useState } from 'react';
import type { LayerToggles } from '../organisms/PinPalette';
import type { MapPinData } from '../organisms/MapView';
import type { PinVariant } from '../molecules/MapPin';
import type { RegionPoint } from '../../domain/state';
import { diffState } from '../../domain/changes';
import { useConsole } from '../../state/ConsoleState';

const inactive = (p: RegionPoint) => p.status === 'closed' || p.status === 'unavailable';

export function useMapLayers(selectedId?: string) {
  const { draft, onAir } = useConsole();
  const [toggles, setToggles] = useState<LayerToggles>({ inactive: true, streetNames: true });

  const pins = useMemo<MapPinData[]>(() => {
    const changed = new Set(diffState(onAir?.state, draft).points.map((c) => c.point.id));
    const variant = (p: RegionPoint): PinVariant =>
      p.id === selectedId ? 'selected' : changed.has(p.id) ? 'draft' : inactive(p) ? 'inactive' : 'live';
    return draft.points.map((p) => ({ id: p.id, kind: p.kind, position: p.position, variant: variant(p) }));
  }, [draft, onAir, selectedId]);

  return { pins, toggles, setToggles };
}
