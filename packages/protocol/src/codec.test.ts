import { describe, expect, it } from 'vitest';
import { Assembler, MAX_BUFFERS } from './assembler';
import { CLOCK_TOLERANCE_S, sign } from './auth';
import { buildBroadcast } from './broadcast';
import { decodeState, encodeState, type Point, type RegionState } from './content';
import { parseFrame, splitFrames } from './frame';
import {
  alertRadiusKm,
  decodeCenter,
  distanceKm,
  encodeCenter,
  fromOffset,
  quantizeCenter,
  toOffset,
} from './geo';
import { fromHex, toHex } from './hex';
import { Receiver, compareToMarker, shouldAlarm, type ReceivedState } from './receiver';
import { TEST_CENTER, TEST_ISSUED_AT, TEST_KEY, TEST_VECTORS } from './testVectors';

const SK = fromHex(TEST_KEY.secretKeyHex);
const TRUSTED = new Map([[0, fromHex(TEST_KEY.publicKeyHex)]]);
const NOW = TEST_ISSUED_AT;
const SIGN = { keyId: 0, issuedAt: TEST_ISSUED_AT, validMinutes: 60 };
const frames = (v: { frames: readonly string[] }) => v.frames.map(fromHex);

const base = { center: TEST_CENTER, drill: false, alertRadius: 0, zones: [] };
const V2: RegionState = {
  ...base,
  alerts: [0x0401, 0x0402],
  points: [
    { type: 1, dx: 350, dy: -1200, status: 'open', hours: { from: 16, to: 40 } },
    { type: 5, dx: -2000, dy: 4560, status: 'open', hours: 'allDay' },
  ],
};
const V3: RegionState = {
  ...base,
  alerts: [0x0401, 0x0402, 0x0403, 0x0803],
  points: Array.from({ length: 20 }, (_, i): Point => ({
    type: (i % 9) + 1,
    dx: (i - 10) * 730,
    dy: ((i * 1370) % 9000) - 4500,
    status: 'open',
    hours: 'allDay',
  })),
};
const V4: RegionState = {
  ...base,
  alerts: [0x0302, 0x0401],
  zones: [{ kind: 0x0401, vertices: [{ dx: -1500, dy: -800 }, { dx: 1200, dy: -800 }, { dx: 1500, dy: 900 }, { dx: -1300, dy: 1100 }] }],
  points: [{ type: 9, dx: 0, dy: 2500, status: 'open', hours: 'allDay' }],
};
const CASES = [
  ['v2', V2, TEST_VECTORS.v2],
  ['v3', V3, TEST_VECTORS.v3],
  ['v4', V4, TEST_VECTORS.v4],
] as const;

describe('geo', () => {
  it('encodes the vector centre', () => {
    expect(toHex(encodeCenter(TEST_CENTER))).toBe('4a48410ef127');
  });

  it('centre round-trips within 2 m', () => {
    for (const c of [TEST_CENTER, { lat: -33.9, lon: 151.2 }, { lat: 0, lon: 0 }, { lat: 89.99, lon: -179.99 }]) {
      const d = decodeCenter(encodeCenter(c));
      expect(distanceKm(c, d) * 1000).toBeLessThan(2);
    }
  });

  it('handles the edges of the range', () => {
    expect(decodeCenter(encodeCenter({ lat: 90, lon: 180 })).lon).toBe(-180);
    expect(decodeCenter(encodeCenter({ lat: 90, lon: 0 })).lat).toBeCloseTo(90, 4);
    expect(decodeCenter(encodeCenter({ lat: -90, lon: -180 }))).toEqual({ lat: -90, lon: -180 });
    expect(() => encodeCenter({ lat: 91, lon: 0 })).toThrow(RangeError);
    expect(() => encodeCenter({ lat: NaN, lon: 0 })).toThrow(RangeError);
  });

  it('offset ↔ lat/lon round-trips exactly', () => {
    const c = quantizeCenter(TEST_CENTER);
    const p = fromOffset(c, 12345, -6789);
    const o = toOffset(c, p);
    expect(o.dx).toBeCloseTo(12345, 6);
    expect(o.dy).toBeCloseTo(-6789, 6);
  });

  it('distance and alert radius', () => {
    expect(distanceKm({ lat: 52.2297, lon: 21.0122 }, { lat: 50.0647, lon: 19.945 })).toBeCloseTo(252, -1);
    expect(alertRadiusKm(0)).toBe(20);
    expect(alertRadiusKm(110)).toBe(440);
  });
});

describe('content STAN', () => {
  it.each(CASES)('%s encodes byte for byte', (_, state, v) => {
    expect(toHex(encodeState(state))).toBe(v.content);
  });

  it.each(CASES)('%s decodes back to the same state', (_, state, v) => {
    const d = decodeState(fromHex(v.content))!;
    expect(d.regionId).toBe('4a48410ef127');
    expect(d.center.lat).toBeCloseTo(TEST_CENTER.lat, 5);
    expect(d.center.lon).toBeCloseTo(TEST_CENTER.lon, 4);
    const { center: _c, regionId: _r, ...rest } = d;
    const { center: _c2, ...expected } = state;
    expect(rest).toEqual(expected);
  });

  it('flags carry drill and alert radius', () => {
    const d = decodeState(encodeState({ ...V2, drill: true, alertRadius: 110 }))!;
    expect(d.drill).toBe(true);
    expect(d.alertRadius).toBe(110);
  });

  it('point status and hours', () => {
    const pts: Point[] = [
      { type: 2, dx: 0, dy: 0, status: 'limited', hours: { from: 44, to: 12 } },
      { type: 3, dx: 0, dy: 0, status: 'empty' },
      { type: 200, dx: 0, dy: 0, status: 'closed', hours: 'allDay' },
    ];
    expect(decodeState(encodeState({ ...base, alerts: [], points: pts }))!.points).toEqual(pts);
  });

  it('rounds positions to 10 m', () => {
    const p = decodeState(encodeState({ ...base, alerts: [], points: [{ type: 1, dx: 1234, dy: -1236, status: 'open' }] }))!;
    expect(p.points[0]).toMatchObject({ dx: 1230, dy: -1240 });
  });

  it('rejects malformed content without throwing', () => {
    const v2 = fromHex(TEST_VECTORS.v2.content);
    const v4 = fromHex(TEST_VECTORS.v4.content);
    expect(decodeState(v2.subarray(0, 7))).toBeUndefined();
    expect(decodeState(fromHex('4a48410ef127000f'))).toBeUndefined(); // 15 alerts announced, none present
    expect(decodeState(v2.subarray(0, v2.length - 1))).toBeUndefined(); // points not a multiple of 6
    expect(decodeState(v4.subarray(0, 18))).toBeUndefined(); // zone cut off
    const twoVertices = v4.slice();
    twoVertices[14] = 2;
    expect(decodeState(twoVertices)).toBeUndefined();
    expect(decodeState(fromHex('4a48410ef1270000'))).toMatchObject({ alerts: [], zones: [], points: [] });
  });

  it('sender errors throw RangeError', () => {
    const bad: Partial<RegionState>[] = [
      { alerts: Array.from({ length: 16 }, (_, i) => i) },
      { alerts: [1, 1] },
      { alertRadius: 128 },
      { points: [{ type: 1, dx: 20480, dy: 0, status: 'open' }] },
      { points: [{ type: 1, dx: 0, dy: 0, status: 'open', hours: { from: 48, to: 1 } }] },
      { points: [{ type: 1, dx: 0, dy: 0, status: 'open', hours: { from: 5, to: 5 } }] },
      { zones: [{ kind: 1, vertices: [{ dx: 0, dy: 0 }, { dx: 10, dy: 0 }] }] },
    ];
    for (const b of bad) expect(() => encodeState({ ...V2, ...b })).toThrow(RangeError);
  });
});

describe('frames', () => {
  it.each(CASES)('buildBroadcast reproduces %s frames', (_, state, v) => {
    expect(buildBroadcast(state, v.messageId, SIGN, SK).map(toHex)).toEqual(v.frames);
  });

  it('parseFrame rejections (SPEC "Odbiór" step 1)', () => {
    const [f1, f2] = frames(TEST_VECTORS.v3);
    const mod = (f: Uint8Array, i: number, b: number) => { const c = f.slice(); c[i] = b; return c; };
    expect(parseFrame(f1.subarray(0, 4))).toEqual({ ok: false, reason: 'too_short' });
    expect(parseFrame(new Uint8Array(141).fill(0x11))).toEqual({ ok: false, reason: 'too_long' });
    expect(parseFrame(mod(f1, 0, 0x21))).toEqual({ ok: false, reason: 'unknown_version' });
    expect(parseFrame(mod(f1, 0, 0x12))).toEqual({ ok: false, reason: 'unknown_type' });
    expect(parseFrame(mod(f1, 3, 0x02))).toEqual({ ok: false, reason: 'bad_numbering' });
    expect(parseFrame(mod(f1, 3, 0x10))).toEqual({ ok: false, reason: 'bad_numbering' });
    expect(parseFrame(mod(f1, 3, 0x32))).toEqual({ ok: false, reason: 'bad_numbering' });
    expect(parseFrame(f1.subarray(0, 100))).toEqual({ ok: false, reason: 'short_middle_frame' });
    expect(parseFrame(f2)).toMatchObject({ ok: true, frame: { nr: 2, count: 2, header: { messageId: 2 } } });
  });

  it('splitFrames refuses more than 15 frames', () => {
    expect(() => splitFrames({ versionType: 0x11, messageId: 1 }, new Uint8Array(15 * 136 + 1))).toThrow(RangeError);
    expect(splitFrames({ versionType: 0x11, messageId: 1 }, new Uint8Array(15 * 136))).toHaveLength(15);
  });
});

describe('assembler', () => {
  it('joins frames in any order and across repeats', () => {
    const [f1, f2] = frames(TEST_VECTORS.v3);
    const a = new Assembler();
    expect(a.push(f2, NOW)).toBeUndefined();
    expect(a.push(f2, NOW + 1)).toBeUndefined();
    const m = a.push(f1, NOW + 2)!;
    expect(toHex(m.body)).toBe(toHex(f1.subarray(4)) + toHex(f2.subarray(4)));
    expect(a.pending).toBe(0);
  });

  it('drops a buffer after 5 min without a new frame', () => {
    const [f1, f2] = frames(TEST_VECTORS.v3);
    const a = new Assembler();
    a.push(f1, NOW);
    expect(a.push(f2, NOW + 301)).toBeUndefined();
    expect(a.pending).toBe(1);
    expect(a.push(f1, NOW + 302)).toBeDefined();
  });

  it('keeps at most 64 buffers, dropping the least recently touched', () => {
    const [f1, f2] = frames(TEST_VECTORS.v3);
    const a = new Assembler();
    a.push(f1, NOW);
    for (let id = 100; id < 100 + MAX_BUFFERS; id++) {
      const junk = f2.slice(0, 20);
      junk[1] = id >> 8;
      junk[2] = id & 0xff;
      a.push(junk, NOW + 1);
    }
    expect(a.pending).toBe(MAX_BUFFERS);
    expect(a.push(f2, NOW + 2)).toBeUndefined(); // frame 1 was dropped
  });
});

describe('receiver', () => {
  const receiver = () => new Receiver({ trustedKeys: TRUSTED });
  const feed = (r: Receiver, fs: Uint8Array[], now = NOW) => fs.map((f) => r.push(f, now)).at(-1)!;

  it.each(CASES)('%s → verified region state', (_, state, v) => {
    const res = feed(receiver(), frames(v));
    expect(res.kind).toBe('state');
    const got = (res as { received: ReceivedState }).received;
    expect(got).toMatchObject({ keyId: 0, messageId: v.messageId, issuedAt: NOW, validUntil: NOW + 3600 });
    expect(got.state.alerts).toEqual(state.alerts);
  });

  it('vector 3 in order 2, 1 → verified; frame 1 alone → pending', () => {
    const [f1, f2] = frames(TEST_VECTORS.v3);
    const r = receiver();
    expect(r.push(f1, NOW)).toEqual({ kind: 'pending' });
    expect(receiver().push(f2, NOW)).toEqual({ kind: 'pending' });
    expect(feed(receiver(), [f2, f1]).kind).toBe('state');
  });

  it('T9 tampered frame numbers never give a false message', () => {
    const [f1, f2] = frames(TEST_VECTORS.v3);
    const relabel = (f: Uint8Array, b: number) => { const c = f.slice(); c[3] = b; return c; };
    // frame 1 relabelled "1 of 1": joined on its own, key ID byte lands on 0x04
    expect(receiver().push(relabel(f1, 0x11), NOW)).toEqual({ kind: 'rejected', status: 'unknown_sender' });
    // swapped numbers: the short frame claims to be first → rejected by step 1, message never completes
    expect(feed(receiver(), [relabel(f2, 0x12), relabel(f1, 0x22)])).toEqual({ kind: 'pending' });
    // every possible numbering byte on every frame
    for (const f of [f1, f2]) {
      for (let b = 0; b < 256; b++) {
        const res = feed(receiver(), [relabel(f, b), ...(b === f[3] ? [] : [f1 === f ? f2 : f1])]);
        if (res.kind === 'state') expect(b).toBe(f[3]);
      }
    }
  });

  it('second copy of the same message → replayed', () => {
    const r = receiver();
    feed(r, frames(TEST_VECTORS.v2));
    expect(feed(r, frames(TEST_VECTORS.v2))).toEqual({ kind: 'rejected', status: 'replayed' });
  });

  it('T13 an older, still valid state of the same region is ignored', () => {
    const r = receiver();
    expect(feed(r, frames(TEST_VECTORS.v3)).kind).toBe('state'); // ID 2
    expect(feed(r, frames(TEST_VECTORS.v2))).toEqual({ kind: 'rejected', status: 'older' }); // ID 1, same minute
  });

  it('T13 marker survives a restart (persisted markers, empty seen)', () => {
    const r1 = receiver();
    feed(r1, frames(TEST_VECTORS.v3));
    const markers = new Map(r1.markers);
    const r2 = new Receiver({ trustedKeys: TRUSTED, markers });
    expect(feed(r2, frames(TEST_VECTORS.v2))).toEqual({ kind: 'rejected', status: 'older' });
    expect(feed(r2, frames(TEST_VECTORS.v3))).toEqual({ kind: 'rejected', status: 'same' });
  });

  it('T13 marker survives expiry of the newer state', () => {
    const header = (messageId: number) => ({ versionType: 0x11, messageId });
    const content = encodeState(V2);
    const older = splitFrames(header(1), sign(header(1), content, { ...SIGN, validMinutes: 240 }, SK));
    const newer = splitFrames(header(2), sign(header(2), content, { ...SIGN, issuedAt: NOW + 60, validMinutes: 15 }, SK));
    const r = receiver();
    expect(feed(r, newer, NOW + 60).kind).toBe('state');
    const afterExpiry = NOW + 60 + 15 * 60 + CLOCK_TOLERANCE_S + 1;
    expect(feed(receiver(), newer, afterExpiry)).toEqual({ kind: 'rejected', status: 'expired' });
    expect(feed(r, older, afterExpiry)).toEqual({ kind: 'rejected', status: 'older' });
  });

  it('newer state replaces the marker', () => {
    const r = receiver();
    feed(r, frames(TEST_VECTORS.v2));
    expect(feed(r, frames(TEST_VECTORS.v3))).toMatchObject({ kind: 'state', received: { messageId: 2 } });
    expect([...r.markers.values()]).toEqual([{ issuedAt: NOW, messageId: 2 }]);
  });

  it('valid signature over bad content → bad_content, marker untouched', () => {
    const header = { versionType: 0x11, messageId: 9 };
    const content = fromHex('4a48410ef127000f'); // 15 alerts announced, none present
    const fs = splitFrames(header, sign(header, content, SIGN, SK));
    const r = receiver();
    expect(feed(r, fs)).toEqual({ kind: 'rejected', status: 'bad_content' });
    expect(r.markers.size).toBe(0);
  });

  it('compareToMarker', () => {
    expect(compareToMarker(undefined, { issuedAt: 1, messageId: 1 })).toBe('newer');
    expect(compareToMarker({ issuedAt: 60, messageId: 9 }, { issuedAt: 120, messageId: 1 })).toBe('newer');
    expect(compareToMarker({ issuedAt: 60, messageId: 9 }, { issuedAt: 60, messageId: 10 })).toBe('newer');
    expect(compareToMarker({ issuedAt: 60, messageId: 9 }, { issuedAt: 60, messageId: 9 })).toBe('same');
    expect(compareToMarker({ issuedAt: 60, messageId: 9 }, { issuedAt: 60, messageId: 8 })).toBe('older');
    expect(compareToMarker({ issuedAt: 60, messageId: 9 }, { issuedAt: 0, messageId: 99 })).toBe('older');
  });

  it('never throws on random bytes from the microphone', () => {
    const r = receiver();
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) & 0xff;
    for (let i = 0; i < 3000; i++) {
      const len = rnd() % 150;
      const f = Uint8Array.from({ length: len }, rnd);
      if (i % 3 === 0 && len > 4) { f[0] = 0x11; f[3] = 0x11; } // reach verify() and decodeState()
      expect(() => r.push(f, NOW)).not.toThrow();
      expect(() => decodeState(f)).not.toThrow();
    }
  });
});

describe('shouldAlarm', () => {
  const got = (
    alertRadius = 0,
    alerts = [0x0302],
    drill = false,
  ): ReceivedState => ({
    regionKey: 'k',
    keyId: 0,
    messageId: 1,
    issuedAt: NOW,
    validUntil: NOW + 3600,
    state: { ...decodeState(fromHex(TEST_VECTORS.v4.content))!, alertRadius, alerts, drill },
  });
  const here = { ...TEST_CENTER, fixedAt: NOW };
  const krakow = { lat: 50.0647, lon: 19.945, fixedAt: NOW };

  it('only with alerts, with the phone inside the radius', () => {
    expect(shouldAlarm(got(), here, NOW)).toBe(true);
        expect(shouldAlarm(got(), krakow, NOW)).toBe(false);
    expect(shouldAlarm(got(110), krakow, NOW)).toBe(true);
    expect(shouldAlarm(got(0, []), here, NOW)).toBe(false);
  });

  it('no position: R = 0 alarms, R > 0 does not', () => {
    expect(shouldAlarm(got(0), undefined, NOW)).toBe(true);
    expect(shouldAlarm(got(1), undefined, NOW)).toBe(false);
  });

  it('a position 30 min old or more counts as none', () => {
    const at = (age: number) => ({ ...krakow, fixedAt: NOW - age });
    expect(shouldAlarm(got(0), at(29 * 60), NOW)).toBe(false);
    expect(shouldAlarm(got(0), at(30 * 60), NOW)).toBe(true);
    expect(shouldAlarm(got(110), at(30 * 60), NOW)).toBe(false);
  });

  it('a drill never alarms', () => {
    expect(shouldAlarm(got(0, [0x0302], true), here, NOW)).toBe(false);
    expect(shouldAlarm(got(0, [0x0302], true), undefined, NOW)).toBe(false);
  });
});
