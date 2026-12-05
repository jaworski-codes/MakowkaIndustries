// MOCK: BHL-15. Stand-in for @fala/protocol until frame encoding and signing exist there.
// Byte sizes follow the field sheet "Fala – protokół v1 (pola)", so frame count and airtime
// are realistic, but the layout is a guess and the signature is all zeros (BHL-28).
// When @fala/protocol exports encodeAlert/encodePoints, replace the imports in cli.ts and delete this file.

export const FRAME_HEADER = 4;
export const FRAME_PAYLOAD = 136;
const FOOTER = 2 + 4 + 2 + 64; // sender, issued, validity, Ed25519 signature

const TYPE_ALERT = 1;
const TYPE_POINTS = 2;

export interface AlertInput {
  code: number;
  region?: number;
  object?: number;
  point?: { dx: number; dy: number };
  exercise: boolean;
  validMinutes: number;
  issuedAt: number; // unix seconds
  sender: number;
}

export interface PointInput {
  type: number;
  status: number;
  object?: number;
  dx?: number;
  dy?: number;
  hours?: [number, number]; // 15-min slots 0–95
}

export interface PointsInput {
  region: number;
  replace: boolean;
  points: PointInput[];
  validMinutes: number;
  issuedAt: number;
  sender: number;
}

export interface EncodedMessage {
  messageId: number;
  body: Uint8Array; // content + footer, before framing
  frames: Uint8Array[]; // each ≤ 140 B, ready for ggwave
}

class Writer {
  private bytes: number[] = [];
  u8(v: number) { this.bytes.push(v & 0xff); }
  u16(v: number) { this.u8(v >> 8); this.u8(v); }
  i16(v: number) { this.u16(v < 0 ? v + 0x10000 : v); }
  u32(v: number) { this.u16(Math.floor(v / 0x10000)); this.u16(v); }
  zeros(n: number) { for (let i = 0; i < n; i++) this.u8(0); }
  done() { return Uint8Array.from(this.bytes); }
}

function footer(w: Writer, m: { sender: number; issuedAt: number; validMinutes: number }) {
  w.u16(m.sender);
  w.u32(m.issuedAt);
  w.u16(m.validMinutes);
  w.zeros(64);
}

function frame(type: number, body: Uint8Array): EncodedMessage {
  const messageId = Math.floor(Math.random() * 0x10000);
  const count = Math.ceil(body.length / FRAME_PAYLOAD);
  if (count > 16) throw new Error(`message too long: ${body.length} B needs ${count} frames, max 16`);
  const frames: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const chunk = body.subarray(i * FRAME_PAYLOAD, (i + 1) * FRAME_PAYLOAD);
    const f = new Uint8Array(FRAME_HEADER + chunk.length);
    f[0] = (1 << 4) | type; // version 1 | type
    f[1] = messageId >> 8;
    f[2] = messageId & 0xff;
    f[3] = (i << 4) | (count - 1); // frame nr | count (0-based)
    f.set(chunk, FRAME_HEADER);
    frames.push(f);
  }
  return { messageId, body, frames };
}

export function encodeAlert(a: AlertInput): EncodedMessage {
  const w = new Writer();
  w.u8((a.region !== undefined ? 1 : 0) | (a.object !== undefined ? 2 : 0) | (a.point ? 4 : 0) | (a.exercise ? 0x80 : 0));
  w.u16(a.code);
  if (a.region !== undefined) w.u16(a.region);
  if (a.object !== undefined) w.u16(a.object);
  if (a.point) { w.i16(a.point.dx); w.i16(a.point.dy); }
  footer(w, a);
  return frame(TYPE_ALERT, w.done());
}

export function encodePoints(p: PointsInput): EncodedMessage {
  const w = new Writer();
  w.u8(p.replace ? 1 : 0);
  w.u16(p.region);
  for (const pt of p.points) {
    w.u8((pt.object !== undefined ? 0x80 : 0) | (pt.hours ? 0x40 : 0) | (pt.type & 0x3f));
    if (pt.object !== undefined) w.u16(pt.object);
    else { w.i16(pt.dx ?? 0); w.i16(pt.dy ?? 0); }
    w.u8(pt.status);
    if (pt.hours) { w.u8(pt.hours[0]); w.u8(pt.hours[1]); }
  }
  footer(w, p);
  return frame(TYPE_POINTS, w.done());
}

// Placeholder dictionaries (BHL-49 will own the real ones).
export const CODES: Record<string, number> = {
  'stay-home': 0xc101,
  'go-to-shelter': 0xc103,
  'boil-water': 0x8201,
  'keep-away-river': 0xc301,
  'all-clear': 0x0001,
};
export const REGIONS: Record<string, { id: number; lat: number; lon: number }> = {
  'WAW-SROD': { id: 0x0101, lat: 52.2357, lon: 21.0272 },
};
export const POINT_TYPES: Record<string, number> = {
  water: 1, power: 2, charging: 3, pharmacy: 4, shelter: 5, fuel: 6, food: 7, medical: 8, assembly: 9,
};
export const STATUSES: Record<string, number> = { active: 0, limited: 1, none: 2, closed: 3 };

export function toDxDy(region: { lat: number; lon: number }, lat: number, lon: number) {
  const dy = Math.round((lat - region.lat) * 111_320);
  const dx = Math.round((lon - region.lon) * 111_320 * Math.cos((region.lat * Math.PI) / 180));
  if (Math.abs(dx) > 32767 || Math.abs(dy) > 32767) throw new Error(`point ${lat},${lon} is more than 32 km from the region centre`);
  return { dx, dy };
}
