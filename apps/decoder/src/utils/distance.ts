import type { LngLat } from '@maplibre/maplibre-react-native';
import type { Dictionary } from '../i18n';

const EARTH_RADIUS_M = 6371000;
const WALKING_SPEED_M_PER_MIN = 80;

export function distanceMeters([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export function formatWalkingDistance(meters: number, t: Dictionary): string {
  const minutes = Math.max(1, Math.round(meters / WALKING_SPEED_M_PER_MIN));
  const rounded = Math.round(meters / 10) * 10;
  const distance = rounded < 1000 ? `${rounded} m` : `${(meters / 1000).toFixed(1).replace('.', t.point.decimalSeparator)} km`;
  return t.point.walking(distance, minutes);
}
