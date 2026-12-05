import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSamples, encodeMessage, SAMPLE_RATE } from './audio.ts';
import { encodeAlert, encodePoints } from './mock-protocol.ts';
import { readWav, writeWav } from './wav.ts';

const base = { validMinutes: 240, issuedAt: 1_765_000_000, sender: 0 };

async function roundTrip(frames: Uint8Array[], repeat: number) {
  const file = join(mkdtempSync(join(tmpdir(), 'fala-')), 'msg.wav');
  writeWav(file, await encodeMessage(frames, 'fast', repeat), SAMPLE_RATE);
  const { samples, sampleRate } = readWav(file);
  expect(sampleRate).toBe(SAMPLE_RATE);
  return decodeSamples(samples);
}

describe('send pipeline', () => {
  it('ALERT is 81 B in one frame and survives WAV round trip', async () => {
    const msg = encodeAlert({ ...base, code: 0xc101, region: 0x0101, exercise: false });
    expect(msg.body.length + 4).toBe(81);
    expect(msg.frames).toHaveLength(1);
    const got = await roundTrip(msg.frames, 1);
    expect(got).toEqual(msg.frames);
  }, 60_000);

  it('20 points need 2 frames; every frame arrives in each repeat', async () => {
    const points = Array.from({ length: 20 }, (_, i) => ({ type: 1, status: 0, dx: i * 10 - 100, dy: -i * 7 }));
    const msg = encodePoints({ ...base, region: 0x0101, replace: true, points });
    expect(msg.frames).toHaveLength(2);
    const got = await roundTrip(msg.frames, 2);
    expect(got).toEqual([...msg.frames, ...msg.frames]);
  }, 120_000);

  it('peak level is −3 dBFS', async () => {
    const msg = encodeAlert({ ...base, code: 1, exercise: true });
    const s = await encodeMessage(msg.frames, 'fast', 1);
    let peak = 0;
    for (const v of s) peak = Math.max(peak, Math.abs(v));
    expect(20 * Math.log10(peak)).toBeCloseTo(-3, 1);
  }, 60_000);
});
