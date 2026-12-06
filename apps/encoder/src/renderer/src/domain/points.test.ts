import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@fala/protocol';
import { DEMO_CENTER, EMPTY_STATE } from './region';
import { buildPoint, kindOf, offsetOf, parseHours, positionOf, sanitizePoint, timeToSlot, toRegionState, typeOf, type PointForm } from './points';

describe('toRegionState', () => {
  it('drops console-only fields before the state leaves the renderer', () => {
    const point = { id: 'p1', label: 'Beczkowóz', type: 1, dx: 10, dy: -20, status: 'open' as const, hours: 'allDay' as const };
    const state = toRegionState({ ...EMPTY_STATE, points: [point] });
    expect(state.points).toEqual([{ type: 1, dx: 10, dy: -20, status: 'open', hours: 'allDay' }]);
    expect(encodeState(state)).toEqual(encodeState({ ...EMPTY_STATE, points: [point] }));
  });
});

const form = (over: Partial<PointForm> = {}): PointForm => ({
  kind: 'water',
  position: { lat: DEMO_CENTER.lat + 0.01, lon: DEMO_CENTER.lon + 0.01 },
  label: '  Beczkowóz  ',
  status: 'open',
  hoursFrom: '',
  hoursTo: '',
  ...over,
});

describe('point kinds', () => {
  it('follow the SPEC type table', () => {
    expect(typeOf('water')).toBe(1);
    expect(typeOf('assembly')).toBe(9);
    expect(kindOf(5)).toBe('shelter');
    expect(kindOf(0)).toBeUndefined();
    expect(kindOf(10)).toBeUndefined();
  });
});

describe('hours', () => {
  it('parses full and half hours only', () => {
    expect(timeToSlot('9')).toBe(18);
    expect(timeToSlot('9:30')).toBe(19);
    expect(timeToSlot('24:00')).toBe(0);
    expect(timeToSlot('9:15')).toBeNull();
    expect(timeToSlot('25')).toBeNull();
  });

  it('treats empty fields as all day and rejects equal times', () => {
    expect(parseHours('', '')).toEqual({ ok: true, value: 'allDay' });
    expect(parseHours('22', '6')).toEqual({ ok: true, value: { from: 44, to: 12 } });
    expect(parseHours('9', '9').ok).toBe(false);
  });
});

describe('buildPoint', () => {
  it('snaps the position to the 10 m grid and round-trips through the protocol', () => {
    const r = buildPoint(form({ hoursFrom: '8', hoursTo: '20' }), 'a');
    if (!r.ok) throw new Error(r.errors.join());
    expect(r.value.label).toBe('Beczkowóz');
    expect(r.value.dx % 10).toBe(0);
    const decoded = decodeState(encodeState({ ...EMPTY_STATE, points: [r.value] }));
    expect(decoded?.points[0]).toMatchObject({ type: 1, dx: r.value.dx, dy: r.value.dy, status: 'open', hours: { from: 16, to: 40 } });
    const back = offsetOf(positionOf(r.value));
    expect(back).toEqual({ dx: r.value.dx, dy: r.value.dy });
  });

  it('rejects a point more than 20 km from the centre', () => {
    const r = buildPoint(form({ position: { lat: DEMO_CENTER.lat + 0.3, lon: DEMO_CENTER.lon } }), 'a');
    expect(r.ok).toBe(false);
  });
});

describe('sanitizePoint', () => {
  const good = { id: 'a', label: 'x', type: 2, dx: 120, dy: -40, status: 'limited', hours: { from: 1, to: 2 } };

  it('keeps a valid point', () => {
    expect(sanitizePoint(good)).toEqual(good);
    expect(sanitizePoint({ ...good, hours: 'allDay' })?.hours).toBe('allDay');
  });

  it('drops anything encodeState would throw on', () => {
    for (const bad of [null, 3, { ...good, id: '' }, { ...good, type: 0 }, { ...good, type: 12 }, { ...good, dx: 15 }, { ...good, dy: 30000 },
      { ...good, status: 'broken' }, { ...good, hours: { from: 4, to: 4 } }, { ...good, hours: { from: 60, to: 2 } }]) {
      expect(sanitizePoint(bad)).toBeNull();
    }
  });
});
