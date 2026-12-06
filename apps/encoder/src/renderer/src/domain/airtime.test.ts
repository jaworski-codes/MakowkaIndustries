import { describe, expect, it } from 'vitest';
import type { Point, RegionState } from '@fala/protocol';
import { estimate } from './airtime';
import { EMPTY_STATE } from './region';

const point: Point = { type: 1, dx: 0, dy: 0, status: 'open' };
const square = [
  { dx: 0, dy: 0 },
  { dx: 100, dy: 0 },
  { dx: 100, dy: 100 },
  { dx: 0, dy: 100 },
];

const state = (alerts: number, points: number, zones: RegionState['zones'] = []): RegionState => ({
  ...EMPTY_STATE,
  alerts: [0x0101, 0x0102, 0x0103, 0x0104].slice(0, alerts),
  points: Array.from({ length: points }, () => point),
  zones,
});

describe('estimate matches the airtime table in SPEC.md', () => {
  it.each([
    ['1 alert', state(1, 0), 10, 67, 1, 3.1],
    ['vector 2', state(2, 2), 24, 81, 1, 3.6],
    ['vector 3', state(4, 20), 136, 197, 2, 8.4],
    ['vector 4', state(2, 1, [{ kind: 0x0401, vertices: square }]), 33, 90, 1, 3.9],
  ])('%s', (_, s, contentBytes, airBytes, frames, seconds) => {
    expect(estimate(s)).toEqual({ contentBytes, airBytes, frames, seconds });
  });

  it('fits 12 points in one frame and needs a second frame for 13', () => {
    expect(estimate(state(0, 12)).frames).toBe(1);
    expect(estimate(state(0, 13)).frames).toBe(2);
  });
});
