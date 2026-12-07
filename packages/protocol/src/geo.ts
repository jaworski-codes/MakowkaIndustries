export interface LatLon {
  lat: number;
  lon: number;
}

export const CENTER_LEN = 6;
export const M_PER_DEG = 111320;
export const EARTH_RADIUS_KM = 6371;
export const OFFSET_UNIT_M = 10;
export const OFFSET_MIN = -2048;
export const OFFSET_MAX = 2047;
export const DEFAULT_ALERT_RADIUS_KM = 20;
export const ALERT_RADIUS_UNIT_KM = 4;

const I24_MAX = 0x7fffff;
const I24_SPAN = 0x800000; // 2^23

// lat: round(lat · 2^23 / 90), lon: round(lon · 2^23 / 180), both i24 big-endian (SPEC "Region").
export function encodeCenter(c: LatLon): Uint8Array {
  if (!Number.isFinite(c.lat) || c.lat < -90 || c.lat > 90) throw new RangeError(`lat out of range: ${c.lat}`);
  if (!Number.isFinite(c.lon) || c.lon < -180 || c.lon > 180) throw new RangeError(`lon out of range: ${c.lon}`);
  const lat = Math.min(Math.round((c.lat * I24_SPAN) / 90), I24_MAX);
  let lon = Math.round((c.lon * I24_SPAN) / 180);
  if (lon === I24_SPAN) lon = -I24_SPAN;
  const out = new Uint8Array(CENTER_LEN);
  writeI24(out, 0, lat);
  writeI24(out, 3, lon);
  return out;
}

export function decodeCenter(bytes: Uint8Array, offset = 0): LatLon {
  return {
    lat: (readI24(bytes, offset) * 90) / I24_SPAN,
    lon: (readI24(bytes, offset + 3) * 180) / I24_SPAN,
  };
}

/** Rounds a centre the way it travels on air; dx/dy must always be computed from this. */
export function quantizeCenter(c: LatLon): LatLon {
  return decodeCenter(encodeCenter(c));
}

// Local equirectangular mapping. It is a contract, not geodesy: both sides use it, so points round-trip.
export function toOffset(center: LatLon, p: LatLon): { dx: number; dy: number } {
  return {
    dx: (p.lon - center.lon) * M_PER_DEG * Math.cos(rad(center.lat)),
    dy: (p.lat - center.lat) * M_PER_DEG,
  };
}

export function fromOffset(center: LatLon, dx: number, dy: number): LatLon {
  return {
    lat: center.lat + dy / M_PER_DEG,
    lon: center.lon + dx / (M_PER_DEG * Math.cos(rad(center.lat))),
  };
}

export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** R from the flags byte (bits 6–0): 0 → 20 km, 1..127 → R · 4 km. */
export function alertRadiusKm(r: number): number {
  return r === 0 ? DEFAULT_ALERT_RADIUS_KM : r * ALERT_RADIUS_UNIT_KM;
}

export function isWithinAlertRadius(center: LatLon, r: number, phone: LatLon): boolean {
  return distanceKm(center, phone) <= alertRadiusKm(r);
}

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function writeI24(out: Uint8Array, at: number, v: number): void {
  out[at] = (v >> 16) & 0xff;
  out[at + 1] = (v >> 8) & 0xff;
  out[at + 2] = v & 0xff;
}

function readI24(b: Uint8Array, at: number): number {
  const v = (b[at] << 16) | (b[at + 1] << 8) | b[at + 2];
  return v & 0x800000 ? v - 0x1000000 : v;
}
