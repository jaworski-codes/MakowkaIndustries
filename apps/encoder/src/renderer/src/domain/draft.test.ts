import { describe, expect, it } from 'vitest';
import { MAX_ALERTS } from '@fala/protocol';
import { ALERTS } from './alerts';
import { parseDraft } from './draft';
import { estimate } from './airtime';
import { EMPTY_STATE } from './region';

const codes = ALERTS.map((a) => a.code);

describe('parseDraft', () => {
  it('returns the empty state for missing or broken JSON', () => {
    expect(parseDraft(null)).toEqual(EMPTY_STATE);
    expect(parseDraft('{not json')).toEqual(EMPTY_STATE);
    expect(parseDraft('null')).toEqual(EMPTY_STATE);
    expect(parseDraft('42')).toEqual(EMPTY_STATE);
  });

  it('keeps a valid draft as it was saved', () => {
    const raw = JSON.stringify({ alerts: [codes[2], codes[0]], drill: true });
    expect(parseDraft(raw)).toEqual({ ...EMPTY_STATE, alerts: [codes[2], codes[0]], drill: true });
  });

  it('drops duplicates, unknown and out-of-range codes and caps at MAX_ALERTS', () => {
    const raw = JSON.stringify({
      alerts: [codes[0], codes[0], 70000, -1, 1.5, '0x0101', 0xffff, ...codes.slice(1, MAX_ALERTS + 2)],
      drill: 'yes',
    });
    const draft = parseDraft(raw);
    expect(draft.alerts).toEqual(codes.slice(0, MAX_ALERTS));
    expect(draft.drill).toBe(false);
    expect(() => estimate(draft)).not.toThrow();
  });
});

describe('parseDraft alert radius', () => {
  it('keeps a radius from the list and falls back to 20 km otherwise', () => {
    expect(parseDraft(JSON.stringify({ alertRadius: 127 })).alertRadius).toBe(127);
    for (const bad of [7, 128, -1, 1.5, '127', null]) {
      expect(parseDraft(JSON.stringify({ alertRadius: bad })).alertRadius).toBe(0);
    }
  });
});

describe('parseDraft points', () => {
  const point = (id: string, dx = 0) => ({ id, label: '', type: 1, dx, dy: 0, status: 'open', hours: 'allDay' });

  it('keeps valid points and drops broken or duplicate ones', () => {
    const raw = JSON.stringify({ alerts: [], points: [point('a'), point('a', 10), { id: 'b', type: 99 }, point('c', 20)] });
    expect(parseDraft(raw).points.map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('stops before the state no longer fits in 15 frames', () => {
    const raw = JSON.stringify({ alerts: [], points: Array.from({ length: 600 }, (_, i) => point(String(i), (i % 400) * 10)) });
    const draft = parseDraft(raw);
    expect(draft.points.length).toBeGreaterThan(0);
    expect(draft.points.length).toBeLessThan(600);
    expect(() => estimate(draft)).not.toThrow();
  });
});
