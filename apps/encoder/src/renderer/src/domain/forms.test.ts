import { describe, expect, it } from 'vitest';
import { buildPoint, formatHours, parseHours, timeToSlot, validateState } from './forms';
import { estimate } from './encoder';
import { diffState } from './changes';
import { DEMO_REGION } from './region';
import type { RegionPoint, RegionState } from './state';

const inside = DEMO_REGION.center;
const outside = { lat: 52.6, lon: 21.0 };

const state = (alerts: number, points: number): RegionState => ({
  exercise: false,
  alerts: [0x0101, 0x0102, 0x0103, 0x0104, 0x0201].slice(0, alerts),
  points: Array.from({ length: points }, (_, i) => ({ id: `p${i}`, kind: 'water', position: inside, status: 'open', label: '' })),
});

describe('hours (30-minute slots)', () => {
  it('maps times to slots like SPEC.md: 8:00 = 16, 24:00 = midnight', () => {
    expect(timeToSlot('8:00')).toBe(16);
    expect(timeToSlot('20:00')).toBe(40);
    expect(timeToSlot('24:00')).toBe(0);
    expect(timeToSlot('8:15')).toBeNull();
    expect(timeToSlot('9')).toBe(18);
    expect(timeToSlot('9.30')).toBe(19);
    expect(timeToSlot('25')).toBeNull();
  });

  it('treats empty fields as all day and allows ranges past midnight', () => {
    expect(parseHours('', '')).toEqual({ ok: true, value: undefined });
    expect(parseHours('22:00', '6:00')).toEqual({ ok: true, value: { from: 44, to: 12 } });
    expect(parseHours('8:00', '8:00').ok).toBe(false);
    expect(formatHours({ from: 16, to: 40 })).toBe('8:00–20:00');
  });
});

describe('buildPoint', () => {
  const form = { kind: 'water' as const, position: inside, label: ' Beczkowóz ', status: 'open' as const, hoursFrom: '', hoursTo: '' };

  it('builds an all-day point', () => {
    expect(buildPoint(form, 'p1')).toEqual({
      ok: true,
      value: { id: 'p1', kind: 'water', position: inside, status: 'open', hours: undefined, label: 'Beczkowóz' },
    });
  });

  it('rejects points over 20 km from the region centre and bad hours', () => {
    const r = buildPoint({ ...form, position: outside, hoursFrom: '8:00', hoursTo: '8:00' }, 'p1');
    expect(!r.ok && r.errors).toHaveLength(2);
  });
});

describe('estimate matches the airtime table in SPEC.md', () => {
  it.each([
    [1, 0, 10, 67, 1, 3.1],
    [2, 2, 24, 81, 1, 3.6],
    // SPEC.md table says ~8,3 s; its own formula gives 8,4 s for frames of 140 B + 57 B.
    [4, 20, 136, 197, 2, 8.4],
  ])('%i alerts + %i points', (alerts, points, content, air, frames, seconds) => {
    expect(estimate(state(alerts, points))).toEqual({ contentBytes: content, airBytes: air, frames, seconds });
  });

  it('fits 12 points in one frame and needs a second frame for 13', () => {
    expect(estimate(state(0, 12)).frames).toBe(1);
    expect(estimate(state(0, 13)).frames).toBe(2);
  });
});

describe('validateState', () => {
  it('accepts an empty state (nothing in force) and rejects duplicate alerts', () => {
    expect(validateState(state(0, 0))).toEqual([]);
    expect(validateState({ ...state(1, 0), alerts: [0x0101, 0x0101] })).toHaveLength(1);
  });
});

describe('diffState', () => {
  it('lists added, changed and removed points; labels do not count', () => {
    const a: RegionPoint = { id: 'a', kind: 'water', position: inside, status: 'open', label: 'x' };
    const b: RegionPoint = { id: 'b', kind: 'fuel', position: inside, status: 'open', label: '' };
    const onAir: RegionState = { ...state(0, 0), points: [a, b] };
    const draft: RegionState = {
      ...onAir,
      points: [{ ...a, label: 'renamed', status: 'closed' }, { id: 'c', kind: 'food', position: inside, status: 'open', label: '' }],
    };
    const d = diffState(onAir, draft);
    expect(d.points.map((c) => `${c.kind}:${c.point.id}`)).toEqual(['changed:a', 'added:c', 'removed:b']);
    expect(diffState(onAir, { ...onAir, points: [{ ...a, label: 'only label' }, b] }).count).toBe(0);
  });
});
