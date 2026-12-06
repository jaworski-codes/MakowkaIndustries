// EXAMPLE: demo region. SPEC.md has no region table: every message carries the region centre,
// so the sender must always use this exact centre or phones will show a second region.
import type { LatLon } from './state';
import { MAX_OFFSET_M, METERS_PER_DEGREE } from './spec';

export type Region = {
  name: string;
  center: LatLon;
  /** Extent of the offline map, west/south/east/north. */
  bbox: [west: number, south: number, east: number, north: number];
};

export const DEMO_REGION: Region = {
  name: 'Warszawa',
  center: { lat: 52.2297, lon: 21.0122 },
  bbox: [20.85, 52.09, 21.28, 52.37],
};

// EXAMPLE: key ID on the receivers' trusted-key list (0x00 is RCB).
export const SENDER = {
  keyId: 0x01,
  name: 'Sztab dzielnicy Śródmieście',
  operator: 'Anna Kowal',
};

/** Inverse of the SPEC.md formula `lat = lat0 + dy / 111320`, `lon = lon0 + dx / (111320 · cos(lat0))`. */
export function offsetMeters(p: LatLon, region: Region = DEMO_REGION): { dx: number; dy: number } {
  const cosLat = Math.cos((region.center.lat * Math.PI) / 180);
  return {
    dx: (p.lon - region.center.lon) * METERS_PER_DEGREE * cosLat,
    dy: (p.lat - region.center.lat) * METERS_PER_DEGREE,
  };
}

export function inRegion(p: LatLon, region: Region = DEMO_REGION): boolean {
  const { dx, dy } = offsetMeters(p, region);
  return Math.abs(dx) <= MAX_OFFSET_M && Math.abs(dy) <= MAX_OFFSET_M;
}
