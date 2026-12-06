// Usage: node --experimental-transform-types --import ./tools/bench/ts-hook.mjs tools/bench/make-wav.mts <passes> <out.wav>
import { writeFileSync } from 'node:fs';
import { SAMPLE_RATE, framesToSamples } from '../../apps/encoder/src/audio/ggwave.ts';
import { toWav } from '../../apps/encoder/src/audio/wav.ts';
import { PASS, PASS_GAP_S } from './vectors.mts';

const [n, out] = [Number(process.argv[2]), process.argv[3]];
if (!Number.isInteger(n) || n < 1 || !out) {
  console.error('usage: make-wav.mts <passes> <out.wav>');
  process.exit(1);
}
const pass = await framesToSamples(PASS);
const gap = PASS_GAP_S * SAMPLE_RATE;
const samples = new Float32Array(n * pass.length + (n - 1) * gap);
for (let i = 0; i < n; i++) samples.set(pass, i * (pass.length + gap));
writeFileSync(out, toWav(samples, SAMPLE_RATE));
console.log(`${out}: ${n} passes x ${PASS.length} frames, ${(samples.length / SAMPLE_RATE).toFixed(1)} s`);
