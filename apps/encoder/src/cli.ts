#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { encodeMessage, SAMPLE_RATE, seconds, type Mode } from './audio.ts';
import {
  CODES, POINT_TYPES, REGIONS, STATUSES, encodeAlert, encodePoints, toDxDy,
  type EncodedMessage, type PointInput,
} from './mock-protocol.ts'; // MOCK: BHL-15
import { play, writeWav } from './wav.ts';

const USAGE = `fala send alert  --code <kod> --region <rejon> [--object <id> | --point <lat,lon>] --valid <czas> [--exercise]
fala send points --file <punkty.json> [--replace]

Opcje send: --out <plik.wav> --repeat <n> (2) --mode normal|fast|fastest (fast)
            --key <plik|attacker> --issued <-2h> --dry-run --yes`;

const RCB = 0x0000;

function fail(msg: string): never {
  console.error(`błąd: ${msg}\n\n${USAGE}`);
  process.exit(1);
}

function parseDuration(s: string, what: string): number {
  const m = /^(-?\d+)(m|h|d)$/.exec(s);
  if (!m) fail(`${what}: "${s}" nie wygląda jak 30m, 4h albo 2d`);
  return Number(m[1]) * { m: 1, h: 60, d: 1440 }[m[2] as 'm' | 'h' | 'd'];
}

function parseValid(s: string): number {
  const min = parseDuration(s, '--valid');
  if (min <= 0 || min > 0xffff) fail('--valid musi być od 1 minuty do ~45 dni');
  return min;
}

function lookup<T>(dict: Record<string, T>, key: string, what: string): T {
  if (key in dict) return dict[key];
  fail(`nieznany ${what} "${key}" (znane: ${Object.keys(dict).join(', ')})`);
}

function parseCode(s: string): number {
  if (/^0x[0-9a-f]{1,4}$/i.test(s)) return parseInt(s, 16);
  return lookup(CODES, s, 'kod');
}

function parseLatLon(v: unknown, what: string): [number, number] {
  const parts = Array.isArray(v) ? v : String(v).split(',');
  const [lat, lon] = parts.map(Number);
  if (parts.length !== 2 || !Number.isFinite(lat) || !Number.isFinite(lon)) fail(`${what}: oczekuję lat,lon`);
  return [lat, lon];
}

function slot(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m || +m[1] > 23 || +m[2] % 15 !== 0) fail(`godzina "${hhmm}" musi być HH:MM co 15 minut`);
  return +m[1] * 4 + +m[2] / 15;
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const clock = (unix: number) => new Date(unix * 1000).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

async function main() {
  // "--issued -3h": a value starting with "-" would otherwise be read as an option
  const args = process.argv.slice(2).flatMap((a, i, all) => (a === '--issued' && all[i + 1]?.startsWith('-') ? [] : all[i - 1] === '--issued' && a.startsWith('-') ? [`--issued=${a}`] : [a]));
  const { values: o, positionals: pos } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      code: { type: 'string' }, region: { type: 'string' }, object: { type: 'string' }, point: { type: 'string' },
      valid: { type: 'string' }, exercise: { type: 'boolean', default: false },
      file: { type: 'string' }, replace: { type: 'boolean', default: false },
      out: { type: 'string' }, repeat: { type: 'string', default: '2' }, mode: { type: 'string', default: 'fast' },
      key: { type: 'string', default: 'keys/rcb.key' }, issued: { type: 'string' },
      'dry-run': { type: 'boolean', default: false }, yes: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (o.help || pos.length === 0) { console.log(USAGE); return; }
  if (pos[0] !== 'send') fail(`nieznana komenda "${pos[0]}"`);

  const now = Math.floor(Date.now() / 1000);
  const issuedAt = o.issued ? now + parseDuration(o.issued, '--issued') * 60 : now;
  const mode = o.mode as Mode;
  if (!['normal', 'fast', 'fastest'].includes(mode)) fail('--mode: normal, fast albo fastest');
  const repeat = Number(o.repeat);
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > 10) fail('--repeat: 1–10');
  const sender = RCB; // MOCK: BHL-28, sender ID will come from the key file

  let msg: EncodedMessage;
  let summary: string;
  let validMinutes: number;

  if (pos[1] === 'alert') {
    if (!o.code || !o.region || !o.valid) fail('alert wymaga --code, --region i --valid');
    if (o.object && o.point) fail('podaj --object albo --point, nie oba');
    const region = lookup(REGIONS, o.region, 'rejon');
    validMinutes = parseValid(o.valid);
    const object = o.object !== undefined ? Number(o.object) : undefined;
    if (object !== undefined && !(Number.isInteger(object) && object >= 0 && object <= 0xffff)) fail('--object: liczba 0–65535');
    const point = o.point ? toDxDy(region, ...parseLatLon(o.point, '--point')) : undefined;
    msg = encodeAlert({ code: parseCode(o.code), region: region.id, object, point, exercise: o.exercise, validMinutes, issuedAt, sender });
    summary = `ALERT   ${o.code}   rejon ${o.region}${object !== undefined ? `   obiekt ${object}` : ''}${point ? `   punkt dx=${point.dx} m dy=${point.dy} m` : ''}${o.exercise ? '   ĆWICZENIA' : ''}`;
  } else if (pos[1] === 'points') {
    if (!o.file) fail('points wymaga --file');
    let json: { region: string; valid?: string; points: Record<string, unknown>[] };
    try { json = JSON.parse(readFileSync(o.file, 'utf8')); } catch (e) { fail(`nie da się wczytać ${o.file}: ${(e as Error).message}`); }
    const region = lookup(REGIONS, json.region, 'rejon');
    validMinutes = parseValid(o.valid ?? json.valid ?? fail('podaj --valid albo "valid" w pliku'));
    const points: PointInput[] = json.points.map((p, i) => {
      const at = p.at !== undefined ? toDxDy(region, ...parseLatLon(p.at, `punkt ${i + 1}: at`)) : undefined;
      if (!at && p.object === undefined) fail(`punkt ${i + 1}: potrzebne "at" albo "object"`);
      const hours = p.hours as [string, string] | undefined;
      return {
        type: lookup(POINT_TYPES, String(p.type), 'typ punktu'),
        status: lookup(STATUSES, String(p.status ?? 'active'), 'status'),
        object: p.object !== undefined ? Number(p.object) : undefined,
        dx: at?.dx, dy: at?.dy,
        hours: hours ? [slot(hours[0]), slot(hours[1])] : undefined,
      };
    });
    msg = encodePoints({ region: region.id, replace: o.replace, points, validMinutes, issuedAt, sender });
    summary = `PUNKTY  ${points.length} punktów   rejon ${json.region}   ${o.replace ? 'zastąp listę' : 'dopisz'}`;
  } else {
    fail(`nieznany typ "${pos[1] ?? ''}" (alert albo points)`);
  }

  const samples = await encodeMessage(msg.frames, mode, repeat);
  const onceS = (await encodeMessage(msg.frames, mode, 1)).length / SAMPLE_RATE;
  const expires = issuedAt + validMinutes * 60;
  console.log(summary);
  console.log(`nadawca 0x${sender.toString(16).padStart(4, '0')} RCB   klucz ${o.key}   podpis: MOCK (zera)`);
  console.log(`ważny   ${clock(issuedAt)} → ${clock(expires)}${expires < now ? '   (JUŻ WYGASŁ)' : ''}`);
  const total = msg.frames.reduce((n, f) => n + f.length, 0);
  console.log(`rozmiar ${total} B → ${msg.frames.length} ${msg.frames.length === 1 ? 'ramka' : 'ramki'} → ~${onceS.toFixed(1)} s × ${repeat} ≈ ${seconds(samples).toFixed(1)} s (${mode})`);
  msg.frames.forEach((f, i) => console.log(`ramka ${i + 1}/${msg.frames.length}  ${hex(f)}`));

  if (o['dry-run']) return;
  if (o.out) {
    writeWav(o.out, samples, SAMPLE_RATE);
    console.log(`zapisano ${o.out}`);
    return;
  }
  if (!o.yes) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ans = (await rl.question('Nadać? [t/N] ')).trim().toLowerCase();
    rl.close();
    if (ans !== 't' && ans !== 'tak') { console.log('anulowano'); return; }
  }
  const tmp = join(tmpdir(), `fala-${msg.messageId.toString(16)}.wav`);
  writeWav(tmp, samples, SAMPLE_RATE);
  console.log('nadaję…');
  play(tmp);
  console.log('nadano');
}

main().catch((e) => { console.error(`błąd: ${(e as Error).message}`); process.exit(1); });
