import { Receiver } from '@fala/protocol';
import { TEST_ISSUED_AT, TEST_KEY, TEST_VECTORS, fromHex } from '@fala/protocol/testing';
import { describe, expect, it } from 'vitest';
import { FRAME_GAP_S, SAMPLE_RATE, decodeSamples, framesToSamples } from './ggwave';
import { fromWav, toWav } from './wav';

const v3 = TEST_VECTORS.v3.frames.map((h) => fromHex(h));
const toHex = (b: Uint8Array) => Buffer.from(b).toString('hex');

describe('ggwave audio', () => {
  it('vector 3 survives frames → WAV → frames bit for bit', async () => {
    const wav = toWav(await framesToSamples(v3), SAMPLE_RATE);
    const { samples, sampleRate } = fromWav(wav);
    const heard = await decodeSamples(samples, sampleRate);
    expect(heard.map(toHex)).toEqual(TEST_VECTORS.v3.frames);
  });

  it('decoded vector 3 verifies as a region state', async () => {
    const heard = await decodeSamples(fromWav(toWav(await framesToSamples(v3), SAMPLE_RATE)).samples);
    const rx = new Receiver({ trustedKeys: new Map([[TEST_KEY.keyId, fromHex(TEST_KEY.publicKeyHex)]]) });
    const results = heard.map((f) => rx.push(f, TEST_ISSUED_AT + 60));
    expect(results.at(-1)).toMatchObject({ kind: 'state', received: { messageId: TEST_VECTORS.v3.messageId } });
  });

  it('a looped broadcast is heard every pass', async () => {
    const pass = await framesToSamples(v3);
    const gap = new Float32Array(Math.round(FRAME_GAP_S * SAMPLE_RATE));
    const twice = Float32Array.from([...pass, ...gap, ...pass]);
    expect((await decodeSamples(twice)).map(toHex)).toEqual([...TEST_VECTORS.v3.frames, ...TEST_VECTORS.v3.frames]);
  });

  it.each([44_100, 22_050, 32_000, 96_000])('decodes a %i Hz recording', async (rate) => {
    const pass = await framesToSamples(v3);
    const rec = Float32Array.from({ length: Math.floor((pass.length * rate) / SAMPLE_RATE) }, (_, i) => pass[Math.floor((i * SAMPLE_RATE) / rate)]);
    expect((await decodeSamples(rec, rate)).map(toHex)).toEqual(TEST_VECTORS.v3.frames);
  });

  it('vector 3 airtime stays within the SPEC estimate (0.9 s + 0.033 s/B per frame, 0.1 s gap)', async () => {
    const spec = v3.reduce((s, f) => s + 0.9 + 0.033 * f.length, 0) + FRAME_GAP_S * (v3.length - 1);
    const seconds = (await framesToSamples(v3)).length / SAMPLE_RATE;
    expect(seconds).toBeGreaterThan(spec * 0.8);
    expect(seconds).toBeLessThanOrEqual(spec);
  });

  it('rejects frames ggwave cannot carry', async () => {
    await expect(framesToSamples([new Uint8Array(141)])).rejects.toThrow(RangeError);
    await expect(framesToSamples([new Uint8Array(0)])).rejects.toThrow(RangeError);
  });
});

describe('wav', () => {
  it('rejects garbage', () => {
    expect(() => fromWav(new Uint8Array(40))).toThrow();
  });
});
