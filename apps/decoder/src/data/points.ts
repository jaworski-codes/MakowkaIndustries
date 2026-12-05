import type { LngLat } from '@maplibre/maplibre-react-native';

export type PointKind = 'water' | 'power' | 'medicine' | 'fuel' | 'shelter' | 'assembly';

export type MapPoint = {
  id: string;
  kind: PointKind;
  name: string;
  address: string;
  lngLat: LngLat;
};

// MOCK: BHL-61
export const mockPoints: MapPoint[] = [
  { id: 'p1', kind: 'power', name: 'Agregat', address: 'ul. Czerwonego Krzyża 6', lngLat: [21.0352, 52.2367] },
  { id: 'p2', kind: 'water', name: 'Beczkowóz', address: 'ul. Solec 81', lngLat: [21.0436, 52.2262] },
  { id: 'p3', kind: 'water', name: 'Studnia oligoceńska', address: 'ul. Ludna 2', lngLat: [21.0395, 52.2318] },
  { id: 'p4', kind: 'medicine', name: 'Apteka dyżurna', address: 'ul. Książęca 4', lngLat: [21.0268, 52.2312] },
  { id: 'p5', kind: 'fuel', name: 'Stacja paliw', address: 'Al. Jerozolimskie 32', lngLat: [21.0158, 52.2318] },
];

export const mapCenter: LngLat = [21.032, 52.2315];
