import {
  OFFSET_MAX,
  OFFSET_MIN,
  OFFSET_UNIT_M,
  fromOffset,
  toOffset,
  type Hours,
  type LatLon,
  type Point,
  type PointStatus,
  type RegionState,
} from '@fala/protocol';
import type { PointKind } from '@fala/tokens';
import { DEMO_CENTER } from './region';

// SPEC "Typy punktów": type codes 1..9 in this order.
export const POINT_KINDS: readonly PointKind[] = ['water', 'generator', 'charging', 'pharmacy', 'shelter', 'fuel', 'food', 'medical', 'assembly'];

export const kindOf = (type: number): PointKind | undefined => POINT_KINDS[type - 1];
export const typeOf = (kind: PointKind): number => POINT_KINDS.indexOf(kind) + 1;

/** A protocol point plus what only the console needs; `id` and `label` never go on air. */
export type ConsolePoint = Point & { id: string; label: string };
export type ConsoleDraft = Omit<RegionState, 'points'> & { points: ConsolePoint[] };

export function toRegionState(draft: ConsoleDraft): RegionState {
  return { ...draft, points: draft.points.map(({ type, dx, dy, status, hours }) => ({ type, dx, dy, status, hours })) };
}

export const POINT_STATUSES: Record<PointStatus, { label: string; hint: string }> = {
  open: { label: 'Czynny', hint: 'Działa normalnie.' },
  limited: { label: 'Ograniczony', hint: 'Działa, ale z kolejką, limitem albo krócej.' },
  empty: { label: 'Brak', hint: 'Punkt stoi, ale chwilowo nic nie wydaje, np. skończyła się woda.' },
  closed: { label: 'Zamknięty', hint: 'Punkt nie działa.' },
};

const SLOT_MINUTES = 30;
const SLOTS_PER_DAY = 48;
const MAX_LABEL = 80;

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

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

/** Both fields empty = all day. */
export function parseHours(from: string, to: string): Result<Hours> {
  if (!from.trim() && !to.trim()) return { ok: true, value: 'allDay' };
  const a = timeToSlot(from);
  const b = timeToSlot(to);
  if (a === null || b === null) {
    return { ok: false, errors: ['Wpisz pełną godzinę albo wpół do, np. 9, 9:30, 18:00. Kwadranse (9:15) nie przejdą, bo telefon dostaje czas co 30 minut.'] };
  }
  if (a === b) return { ok: false, errors: ['Godzina otwarcia i zamknięcia muszą się różnić. Puste pola = cała doba.'] };
  return { ok: true, value: { from: a, to: b } };
}

export function formatHours(hours: Hours | undefined): string {
  if (hours === undefined) return 'bez godzin';
  return hours === 'allDay' ? 'cała doba' : `${slotToTime(hours.from)}–${slotToTime(hours.to)}`;
}

/** Offset in metres, rounded to the 10 m grid the phone sees; null outside ±20 km of the region centre. */
export function offsetOf(position: LatLon): { dx: number; dy: number } | null {
  const { dx, dy } = toOffset(DEMO_CENTER, position);
  const ux = Math.round(dx / OFFSET_UNIT_M);
  const uy = Math.round(dy / OFFSET_UNIT_M);
  if ([ux, uy].some((u) => u < OFFSET_MIN || u > OFFSET_MAX)) return null;
  return { dx: ux * OFFSET_UNIT_M, dy: uy * OFFSET_UNIT_M };
}

export const positionOf = (p: { dx: number; dy: number }): LatLon => fromOffset(DEMO_CENTER, p.dx, p.dy);

export type PointForm = { kind: PointKind; position: LatLon; label: string; status: PointStatus; hoursFrom: string; hoursTo: string };

export function buildPoint(form: PointForm, id: string): Result<ConsolePoint> {
  const errors: string[] = [];
  const offset = offsetOf(form.position);
  if (!offset) errors.push('Punkt leży dalej niż 20 km od środka rejonu.');
  const hours = parseHours(form.hoursFrom, form.hoursTo);
  if (!hours.ok) errors.push(...hours.errors);
  if (!offset || !hours.ok) return { ok: false, errors };
  return {
    ok: true,
    value: { id, label: form.label.trim().slice(0, MAX_LABEL), type: typeOf(form.kind), ...offset, status: form.status, hours: hours.value },
  };
}

const isSlot = (s: unknown): s is number => Number.isInteger(s) && (s as number) >= 0 && (s as number) < SLOTS_PER_DAY;
const isOffset = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v / OFFSET_UNIT_M) && v / OFFSET_UNIT_M >= OFFSET_MIN && v / OFFSET_UNIT_M <= OFFSET_MAX;

/** Rebuilds a point read from storage; anything encodeState could throw on gives null. */
export function sanitizePoint(raw: unknown): ConsolePoint | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.id !== 'string' || !p.id || typeof p.type !== 'number' || !kindOf(p.type)) return null;
  if (!isOffset(p.dx) || !isOffset(p.dy) || !(typeof p.status === 'string' && p.status in POINT_STATUSES)) return null;
  let hours: Hours | undefined;
  if (p.hours === 'allDay') hours = 'allDay';
  else if (p.hours !== undefined) {
    const h = p.hours as { from?: unknown; to?: unknown } | null;
    if (!h || !isSlot(h.from) || !isSlot(h.to) || h.from === h.to) return null;
    hours = { from: h.from, to: h.to };
  }
  const label = typeof p.label === 'string' ? p.label.slice(0, MAX_LABEL) : '';
  return { id: p.id, label, type: p.type, dx: p.dx, dy: p.dy, status: p.status as PointStatus, hours };
}
