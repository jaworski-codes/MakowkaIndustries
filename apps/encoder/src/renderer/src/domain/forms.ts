import type { PointKind } from '@fala/tokens';
import { VALIDITY_UNIT_MIN } from '@fala/protocol';
import type { Hours, LatLon, PointStatus, RegionPoint, RegionState } from './state';
import { ALERTS, MAX_ALERTS, MAX_CONTENT_LEN, SLOT_MINUTES, SLOTS_PER_DAY } from './spec';
import { contentLength } from './encoder';
import { DEMO_REGION, inRegion } from './region';

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const VALIDITY_OPTIONS: { label: string; minutes: number }[] = [
  { label: '1 godzina', minutes: 60 },
  { label: '2 godziny', minutes: 120 },
  { label: '6 godzin', minutes: 360 },
  { label: '12 godzin', minutes: 720 },
  { label: '24 godziny', minutes: 1440 },
  { label: '48 godzin', minutes: 2880 },
];

export const REPEAT_OPTIONS = [1, 2, 3, 5];

export const POINT_STATUSES: Record<PointStatus, { label: string; hint: string }> = {
  open: { label: 'Czynny', hint: 'Działa normalnie.' },
  limited: { label: 'Ograniczony', hint: 'Działa, ale z kolejką, limitem albo krócej.' },
  unavailable: { label: 'Brak', hint: 'Punkt stoi, ale chwilowo nic nie wydaje, np. skończyła się woda.' },
  closed: { label: 'Zamknięty', hint: 'Punkt nie działa.' },
};

/** "9", "9:30", "9.30" → slot; null unless on a 30-minute boundary. "24:00" is midnight, slot 0. */
export function timeToSlot(time: string): number | null {
  const m = time.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?$/);
  if (!m) return null;
  const minutesPart = Number(m[2] ?? 0);
  const minutes = Number(m[1]) * 60 + minutesPart;
  if (minutesPart > 59 || minutes > 24 * 60 || minutes % SLOT_MINUTES !== 0) return null;
  return (minutes / SLOT_MINUTES) % SLOTS_PER_DAY;
}

export function slotToTime(slot: number): string {
  const minutes = slot * SLOT_MINUTES;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Both empty = open all day. */
export function parseHours(from: string, to: string): Result<Hours | undefined> {
  if (!from.trim() && !to.trim()) return { ok: true, value: undefined };
  const a = timeToSlot(from);
  const b = timeToSlot(to);
  if (a === null || b === null) return { ok: false, errors: ['Wpisz pełną godzinę albo wpół do, np. 9, 9:30, 18:00. Kwadranse (9:15) nie przejdą, bo telefon dostaje czas co 30 minut.'] };
  if (a === b) return { ok: false, errors: ['Godzina otwarcia i zamknięcia muszą się różnić. Puste pola = cała doba.'] };
  return { ok: true, value: { from: a, to: b } };
}

export function formatHours(hours: Hours | undefined): string {
  return hours ? `${slotToTime(hours.from)}–${slotToTime(hours.to)}` : 'cała doba';
}

export type PointForm = {
  kind: PointKind;
  position: LatLon;
  label: string;
  status: PointStatus;
  hoursFrom: string;
  hoursTo: string;
};

export function buildPoint(form: PointForm, id: string): Result<RegionPoint> {
  const errors: string[] = [];
  if (!inRegion(form.position)) errors.push(`Punkt leży dalej niż 20 km od środka rejonu ${DEMO_REGION.name}.`);
  const hours = parseHours(form.hoursFrom, form.hoursTo);
  if (!hours.ok) errors.push(...hours.errors);
  if (errors.length || !hours.ok) return { ok: false, errors };
  return {
    ok: true,
    value: { id, kind: form.kind, position: form.position, status: form.status, hours: hours.value, label: form.label.trim() },
  };
}

export function validateState(state: RegionState): string[] {
  const errors: string[] = [];
  if (state.alerts.length > MAX_ALERTS) errors.push(`Najwyżej ${MAX_ALERTS} komunikatów naraz.`);
  if (new Set(state.alerts).size !== state.alerts.length) errors.push('Ten sam komunikat jest na liście dwa razy.');
  if (state.alerts.some((code) => !ALERTS.some((a) => a.code === code))) errors.push('Na liście jest kod spoza słownika.');
  if (contentLength(state) > MAX_CONTENT_LEN) errors.push('Stan rejonu nie mieści się w 15 ramkach. Usuń część punktów.');
  return errors;
}

export function validityUnits(minutes: number): number {
  return Math.ceil(minutes / VALIDITY_UNIT_MIN);
}
