import type { LngLat } from '@maplibre/maplibre-react-native';
import { fromOffset, type Hours, type PointStatus, type ReceivedState } from '@fala/protocol';
import { senderName } from './trustedKeys';

export type PointKind =
  | 'water'
  | 'generator'
  | 'charging'
  | 'pharmacy'
  | 'shelter'
  | 'fuel'
  | 'food'
  | 'medical'
  | 'assembly'
  | 'other';

// SPEC "Typy punktów": index = type code; 0 and 10..255 are reserved and shown as "other".
const kindsByType: PointKind[] = [
  'other',
  'water',
  'generator',
  'charging',
  'pharmacy',
  'shelter',
  'fuel',
  'food',
  'medical',
  'assembly',
];

export const pointKindLabels: Record<PointKind, string> = {
  water: 'Woda',
  generator: 'Agregat',
  charging: 'Ładowanie telefonów',
  pharmacy: 'Apteka',
  shelter: 'Schron',
  fuel: 'Paliwo',
  food: 'Jedzenie',
  medical: 'Punkt medyczny',
  assembly: 'Punkt zbiórki',
  other: 'Inny',
};

export const pointStatusLabels: Record<PointStatus, string> = {
  open: 'Czynny',
  limited: 'Ograniczony',
  empty: 'Brak',
  closed: 'Zamknięty',
};

export type MapPoint = {
  id: string;
  kind: PointKind;
  lngLat: LngLat;
  status: PointStatus;
  hours?: Hours;
  sender: string;
};

export function toMapPoints(received: ReceivedState): MapPoint[] {
  const { center } = received.state;
  return received.state.points.map((point, index) => {
    const { lat, lon } = fromOffset(center, point.dx, point.dy);
    return {
      id: `${received.regionKey}:${received.messageId}:${index}`,
      kind: kindsByType[point.type] ?? 'other',
      lngLat: [lon, lat],
      status: point.status,
      hours: point.hours,
      sender: senderName(received.keyId),
    };
  });
}

export function formatHours(hours: Hours | undefined): string | null {
  if (!hours) return null;
  if (hours === 'allDay') return 'całą dobę';
  return `${formatSlot(hours.from)}–${formatSlot(hours.to)}`;
}

function formatSlot(slot: number): string {
  return `${Math.floor(slot / 2)}:${slot % 2 ? '30' : '00'}`;
}

export const mapCenter: LngLat = [21.032, 52.2315];
