import { describe, expect, it } from 'vitest';
import { bearingDegrees } from './distance';

const palace: [number, number] = [21.0067, 52.2318];

describe('bearingDegrees', () => {
  it('points north', () => {
    expect(bearingDegrees(palace, [21.0067, 52.2418])).toBeCloseTo(0, 1);
  });

  it('points east', () => {
    expect(bearingDegrees(palace, [21.0167, 52.2318])).toBeCloseTo(90, 0);
  });

  it('points south', () => {
    expect(bearingDegrees(palace, [21.0067, 52.2218])).toBeCloseTo(180, 1);
  });

  it('points west within 0..360', () => {
    expect(bearingDegrees(palace, [20.9967, 52.2318])).toBeCloseTo(270, 0);
  });
});
