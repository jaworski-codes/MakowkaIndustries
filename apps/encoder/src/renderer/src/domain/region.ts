import { quantizeCenter, type RegionState } from '@fala/protocol';

// EXAMPLE: demo region (Warszawa). Phones tell regions apart by the centre, so it must not change between messages.
export const DEMO_CENTER = quantizeCenter({ lat: 52.2297, lon: 21.0122 });

export const EMPTY_STATE: RegionState = { center: DEMO_CENTER, drill: false, alertRadius: 0, alerts: [], zones: [], points: [] };
