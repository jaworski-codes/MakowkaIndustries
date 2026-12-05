import type { LngLat } from '@maplibre/maplibre-react-native';

export type PointKind = 'water' | 'power' | 'medicine' | 'fuel' | 'shelter' | 'assembly';

export const pointKindLabels: Record<PointKind, string> = {
  water: 'Woda pitna',
  power: 'Prąd, agregat',
  medicine: 'Leki',
  fuel: 'Paliwo',
  shelter: 'Schronienie',
  assembly: 'Punkt zborny',
};

export type MapPoint = {
  id: string;
  kind: PointKind;
  name: string;
  address: string;
  lngLat: LngLat;
  availability: string;
  note?: string;
  sender: string;
};

// MOCK: BHL-61
export const mockPoints: MapPoint[] = [
  {
    id: 'p1',
    kind: 'power',
    name: 'Agregat',
    address: 'ul. Czerwonego Krzyża 6',
    lngLat: [21.0352, 52.2367],
    availability: 'Do 22:00',
    note: 'ładowanie telefonów',
    sender: 'Sztab dzielnicy Śródmieście',
  },
  {
    id: 'p2',
    kind: 'water',
    name: 'Beczkowóz',
    address: 'ul. Solec 81',
    lngLat: [21.0436, 52.2262],
    availability: 'Od 18:00',
    note: 'przynieś własne naczynia',
    sender: 'Sztab dzielnicy Śródmieście',
  },
  {
    id: 'p3',
    kind: 'water',
    name: 'Studnia oligoceńska',
    address: 'ul. Ludna 2',
    lngLat: [21.0395, 52.2318],
    availability: 'Do 21:00',
    sender: 'Sztab kryzysowy m.st. Warszawy',
  },
  {
    id: 'p4',
    kind: 'medicine',
    name: 'Apteka dyżurna',
    address: 'ul. Książęca 4',
    lngLat: [21.0268, 52.2312],
    availability: 'Od 19:00',
    note: 'leki na receptę i insulina',
    sender: 'Sztab kryzysowy m.st. Warszawy',
  },
  {
    id: 'p5',
    kind: 'fuel',
    name: 'Stacja paliw',
    address: 'Al. Jerozolimskie 32',
    lngLat: [21.0158, 52.2318],
    availability: 'Dostawa o 16:00',
    note: 'limit 20 l',
    sender: 'Sztab dzielnicy Śródmieście',
  },
];

export const mapCenter: LngLat = [21.032, 52.2315];
