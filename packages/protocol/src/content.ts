import { CENTER_LEN, OFFSET_MAX, OFFSET_MIN, OFFSET_UNIT_M, decodeCenter, encodeCenter, type LatLon } from './geo';
import { toHex } from './hex';

export type PointStatus = 'open' | 'limited' | 'empty' | 'closed';
const STATUSES: readonly PointStatus[] = ['open', 'limited', 'empty', 'closed'];

/** 30-minute slots 0..47 in Polish time; `to < from` crosses midnight. */
export type Hours = { from: number; to: number } | 'allDay';

export interface Offset {
  dx: number; // metres east of the region centre
  dy: number; // metres north
}

export interface Point extends Offset {
  type: number;
  status: PointStatus;
  hours?: Hours; // undefined: shown without hours
}

export interface Zone {
  kind: number; // alert code
  vertices: Offset[];
}

export interface RegionState {
  center: LatLon;
  drill: boolean;
  alertRadius: number; // R, 0..127 (see alertRadiusKm)
  alerts: number[];
  zones: Zone[];
  points: Point[];
}

export interface DecodedRegionState extends RegionState {
  /** Hex of the 6 centre bytes: identifies the region together with the key ID. */
  regionId: string;
}

export const MIN_CONTENT_LEN = 8;
export const MAX_ALERTS = 15;
export const MAX_ZONES = 15;
export const MIN_VERTICES = 3;
export const MAX_VERTICES = 255;
export const POINT_LEN = 6;
const ALL_DAY_SLOT = 63;
const MAX_SLOT = 47;

export function encodeState(s: RegionState): Uint8Array {
  if (!Number.isInteger(s.alertRadius) || s.alertRadius < 0 || s.alertRadius > 127) {
    throw new RangeError(`alertRadius out of range: ${s.alertRadius}`);
  }
  if (s.alerts.length > MAX_ALERTS) throw new RangeError(`too many alerts: ${s.alerts.length}`);
  if (s.zones.length > MAX_ZONES) throw new RangeError(`too many zones: ${s.zones.length}`);
  if (new Set(s.alerts).size !== s.alerts.length) throw new RangeError('duplicate alert codes');

  const out: number[] = [...encodeCenter(s.center)];
  out.push((s.drill ? 0x80 : 0) | s.alertRadius);
  out.push((s.zones.length << 4) | s.alerts.length);
  for (const a of s.alerts) out.push(...u16(a, 'alert code'));
  for (const z of s.zones) {
    if (z.vertices.length < MIN_VERTICES || z.vertices.length > MAX_VERTICES) {
      throw new RangeError(`zone must have ${MIN_VERTICES}..${MAX_VERTICES} vertices, got ${z.vertices.length}`);
    }
    out.push(...u16(z.kind, 'zone kind'), z.vertices.length);
    for (const v of z.vertices) out.push(...encodePosition(v));
  }
  for (const p of s.points) {
    if (!Number.isInteger(p.type) || p.type < 0 || p.type > 0xff) throw new RangeError(`point type out of range: ${p.type}`);
    out.push(p.type, ...encodePosition(p), ...u16(encodeStatusHours(p), 'status'));
  }
  return Uint8Array.from(out);
}

/** Never throws: garbage gives undefined (treated like `malformed`, SPEC "Type 1 content"). */
export function decodeState(c: Uint8Array): DecodedRegionState | undefined {
  if (c.length < MIN_CONTENT_LEN) return undefined;
  const nZones = c[7] >> 4;
  const nAlerts = c[7] & 0x0f;
  let at = MIN_CONTENT_LEN;
  if (at + 2 * nAlerts > c.length) return undefined;
  const alerts: number[] = [];
  for (let i = 0; i < nAlerts; i++, at += 2) alerts.push(readU16(c, at));

  const zones: Zone[] = [];
  for (let i = 0; i < nZones; i++) {
    if (at + 3 > c.length) return undefined;
    const kind = readU16(c, at);
    const k = c[at + 2];
    at += 3;
    if (k < MIN_VERTICES || at + 3 * k > c.length) return undefined;
    const vertices: Offset[] = [];
    for (let j = 0; j < k; j++, at += 3) vertices.push(decodePosition(c, at));
    zones.push({ kind, vertices });
  }

  if ((c.length - at) % POINT_LEN !== 0) return undefined;
  const points: Point[] = [];
  for (; at < c.length; at += POINT_LEN) {
    const sh = readU16(c, at + 4);
    const hours = decodeHours((sh >> 8) & 0x3f, (sh >> 2) & 0x3f);
    points.push({
      type: c[at],
      ...decodePosition(c, at + 1),
      status: STATUSES[sh >> 14],
      ...(hours ? { hours } : {}),
    });
  }

  return {
    center: decodeCenter(c),
    regionId: toHex(c.subarray(0, CENTER_LEN)),
    drill: (c[6] & 0x80) !== 0,
    alertRadius: c[6] & 0x7f,
    alerts,
    zones,
    points,
  };
}

// Position: dx bits 23–12, dy bits 11–0, each i12 in 10 m units.
function encodePosition(o: Offset): number[] {
  const dx = Math.round(o.dx / OFFSET_UNIT_M);
  const dy = Math.round(o.dy / OFFSET_UNIT_M);
  for (const v of [dx, dy]) {
    if (!Number.isFinite(v) || v < OFFSET_MIN || v > OFFSET_MAX) throw new RangeError(`offset out of ±20 km: ${o.dx}, ${o.dy}`);
  }
  const v = ((dx & 0xfff) << 12) | (dy & 0xfff);
  return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
}

function decodePosition(c: Uint8Array, at: number): Offset {
  const v = (c[at] << 16) | (c[at + 1] << 8) | c[at + 2];
  return { dx: i12(v >> 12) * OFFSET_UNIT_M, dy: i12(v & 0xfff) * OFFSET_UNIT_M };
}

// Status and hours u16: status bits 15–14, from 13–8, to 7–2, reserved 1–0.
function encodeStatusHours(p: Point): number {
  const status = STATUSES.indexOf(p.status);
  if (status < 0) throw new RangeError(`unknown point status: ${p.status}`);
  let from = 0;
  let to = 0; // from = to < 48: shown without hours
  if (p.hours === 'allDay') {
    from = to = ALL_DAY_SLOT;
  } else if (p.hours) {
    ({ from, to } = p.hours);
    for (const s of [from, to]) {
      if (!Number.isInteger(s) || s < 0 || s > MAX_SLOT) throw new RangeError(`hour slot out of range: ${s}`);
    }
    if (from === to) throw new RangeError('hours: from equals to (use allDay)');
  }
  return (status << 14) | (from << 8) | (to << 2);
}

function decodeHours(from: number, to: number): Hours | undefined {
  if (from === ALL_DAY_SLOT && to === ALL_DAY_SLOT) return 'allDay';
  if (from > MAX_SLOT || to > MAX_SLOT || from === to) return undefined;
  return { from, to };
}

function u16(v: number, what: string): [number, number] {
  if (!Number.isInteger(v) || v < 0 || v > 0xffff) throw new RangeError(`${what} out of range: ${v}`);
  return [v >> 8, v & 0xff];
}

function readU16(c: Uint8Array, at: number): number {
  return (c[at] << 8) | c[at + 1];
}

function i12(v: number): number {
  return v & 0x800 ? v - 0x1000 : v;
}
