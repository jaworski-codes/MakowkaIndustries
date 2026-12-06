import { quantizeCenter } from '@fala/protocol';
import type { ConsoleDraft } from './points';

// EXAMPLE: demo region (Warszawa). Phones tell regions apart by the centre, so it must not change between messages.
export const DEMO_CENTER = quantizeCenter({ lat: 52.2297, lon: 21.0122 });

export const EMPTY_STATE: ConsoleDraft = { center: DEMO_CENTER, drill: false, alertRadius: 0, alerts: [], zones: [], points: [] };

// SPEC "Zasięg alertów": R = 0 → 20 km, otherwise R · 4 km. R = 127 (508 km) reaches all of Poland from Warsaw.
export const ALERT_RADII: { r: number; label: string }[] = [
  { r: 0, label: '20 km' },
  { r: 13, label: '52 km' },
  { r: 25, label: '100 km' },
  { r: 50, label: '200 km' },
  { r: 127, label: 'Cała Polska' },
];

// Extent of the offline map (west, south, east, north), same as tools/map/fetch-map.mjs.
export const MAP_BBOX: [number, number, number, number] = [20.85, 52.1, 21.15, 52.35];
