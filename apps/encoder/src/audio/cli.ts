import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SAMPLE_RATE, decodeSamples, framesToSamples } from './ggwave.ts';
import { fromWav, toWav } from './wav.ts';

const USAGE = `usage (frames as hex, in order 1..n):
  npm run audio -w @fala/encoder -- wav <out.wav> <frame-hex>...   write one pass of the frames
  npm run audio -w @fala/encoder -- play <frame-hex>...            loop the frames on the speaker until Ctrl+C (macOS)
  npm run audio -w @fala/encoder -- decode <in.wav>                print every frame heard in a recording`;

function parseFrames(args: string[]): Uint8Array[] {
  if (args.length === 0) fail('no frames given');
  return args.map((hex, i) => {
    if (!/^([0-9a-f]{2})+$/i.test(hex)) fail(`frame ${i + 1} is not hex`);
    return Uint8Array.from(Buffer.from(hex, 'hex'));
  });
}

function fail(msg: string): never {
  console.error(`${msg}\n\n${USAGE}`);
  process.exit(1);
}

async function writeWav(path: string, frames: Uint8Array[]) {
  const samples = await framesToSamples(frames);
  writeFileSync(path, toWav(samples, SAMPLE_RATE));
  return samples.length / SAMPLE_RATE;
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === 'wav') {
  const [out, ...hex] = args;
  if (!out) fail('missing output path');
  const seconds = await writeWav(out, parseFrames(hex));
  console.log(`${out}: ${hex.length} frame(s), ${seconds.toFixed(1)} s`);
} else if (cmd === 'play') {
  const path = join(mkdtempSync(join(tmpdir(), 'fala-')), 'broadcast.wav');
  const seconds = await writeWav(path, parseFrames(args));
  console.log(`looping ${args.length} frame(s), ${seconds.toFixed(1)} s per pass; Ctrl+C to stop`);
  for (let pass = 1; ; pass++) {
    const r = spawnSync('afplay', [path], { stdio: 'inherit' });
    if (r.error || r.status !== 0) fail(`afplay failed: ${r.error?.message ?? `exit ${r.status}`}`);
    console.log(`pass ${pass} done`);
  }
} else if (cmd === 'decode') {
  if (!args[0]) fail('missing input path');
  const { samples, sampleRate } = fromWav(readFileSync(args[0]));
  const frames = await decodeSamples(samples, sampleRate);
  for (const f of frames) console.log(Buffer.from(f).toString('hex'));
  console.error(`${frames.length} frame(s) in ${(samples.length / sampleRate).toFixed(1)} s @ ${sampleRate} Hz`);
} else {
  fail(cmd ? `unknown command: ${cmd}` : 'missing command');
}
