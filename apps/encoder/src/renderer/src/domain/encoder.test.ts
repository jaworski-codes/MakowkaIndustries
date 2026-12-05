import { describe, expect, it } from 'vitest';
import { estimate } from './encoder';
import { DEMO_REGION } from './region';
import type { RegionState } from './state';

const inside = DEMO_REGION.center;

const state = (alerts: number, points: number): RegionState => ({
  exercise: false,
  alerts: [0x0101, 0x0102, 0x0103, 0x0104, 0x0201].slice(0, alerts),
  points: Array.from({ length: points }, (_, i) => ({ id: `p${i}`, kind: 'water', position: inside, status: 'open', label: '' })),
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
