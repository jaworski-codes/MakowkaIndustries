// Usage: node --experimental-transform-types --import ./tools/bench/ts-hook.mjs tools/bench/analyze.mts <metro.log> <passes>
import { readFileSync } from 'node:fs';
import { Assembler } from '../../packages/protocol/src/assembler.ts';
import { verify } from '../../packages/protocol/src/auth.ts';
import { fromHex } from '../../packages/protocol/src/hex.ts';
import { TEST_ISSUED_AT, TEST_KEY } from '../../packages/protocol/src/testVectors.ts';
import { PASS_HEX } from './vectors.mts';

const [path, n] = [process.argv[2], Number(process.argv[3])];
if (!path || !Number.isInteger(n) || n < 1) {
  console.error('usage: analyze.mts <metro.log> <passes>');
  process.exit(1);
}

type Line = { t: number; hex?: string };
const lines: Line[] = [];
for (const m of readFileSync(path, 'utf8').matchAll(/\[fala\] (frame|undecoded) (\S+)(?: ([0-9a-f]+))?/g)) {
  lines.push({ t: Date.parse(m[2]), hex: m[1] === 'frame' ? m[3] : undefined });
}
if (lines.length === 0) {
  console.error(`no "[fala] frame" lines in ${path}`);
  process.exit(1);
}

const sent = new Map(PASS_HEX.map((h) => [h, 0]));
let corrupted = 0;
let undecoded = 0;
for (const l of lines) {
  if (l.hex === undefined) undecoded++;
  else if (sent.has(l.hex)) sent.set(l.hex, sent.get(l.hex)! + 1);
  else corrupted++;
}
const good = [...sent.values()].reduce((a, b) => a + b, 0);
const expected = n * PASS_HEX.length;

// Every complete message is verified on its own (no `seen`), so each repeat counts.
const assembler = new Assembler();
const trusted = new Map([[TEST_KEY.keyId, fromHex(TEST_KEY.publicKeyHex)]]);
const t0 = lines[0].t;
let verified = 0;
let rejected = 0;
let firstFullS: number | undefined;
for (const l of lines) {
  if (!l.hex) continue;
  const msg = assembler.push(fromHex(l.hex), TEST_ISSUED_AT + 60);
  if (!msg) continue;
  if (verify(msg.header, msg.body, trusted, TEST_ISSUED_AT + 60).status === 'verified') {
    verified++;
    firstFullS ??= (l.t - t0) / 1000;
  } else rejected++;
}

const goodBytes = [...sent].reduce((s, [h, c]) => s + (h.length / 2) * c, 0);
const spanS = (lines.at(-1)!.t - t0) / 1000;
const pct = (x: number) => `${((100 * x) / expected).toFixed(1)}%`;

console.log(`log: ${path}, ${n} passes, ${expected} frames sent, span ${spanS.toFixed(1)} s`);
console.log(`frames ok: ${good} (${pct(good)}), lost: ${expected - good} (${pct(expected - good)})`);
console.log(`  of the lost: undecoded ${undecoded}, decoded with wrong bytes ${corrupted}, not heard ${Math.max(0, expected - good - undecoded - corrupted)}`);
for (const [h, c] of sent) console.log(`  ${h.length / 2} B frame: ${c}/${n}`);
console.log(`messages verified: ${verified}/${n * 3}, rejected: ${rejected}`);
console.log(`goodput: ${spanS > 0 ? ((goodBytes * 8) / spanS).toFixed(0) : '-'} bit/s (correct frame bytes / log span)`);
console.log(`first verified message: ${firstFullS?.toFixed(1) ?? '-'} s after the first log line`);
