import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Receiver, encryptSecretKey, generateKeyPair, quantizeCenter, type RegionState } from '@fala/protocol';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { decodeSamples, framesToSamples } from '../audio/ggwave';
import { RESIGN_BEFORE_S, createBroadcaster, resignBefore } from './broadcast';
import { createSigner } from './signer';

const T = 1_796_558_400;
const PASSWORD = 'correct horse battery';
const STATE: RegionState = {
  center: quantizeCenter({ lat: 52.2297, lon: 21.0122 }),
  drill: false,
  alertRadius: 0,
  alerts: [1, 2],
  zones: [],
  points: [{ type: 1, dx: 100, dy: -200, status: 'open', hours: 'allDay' }],
};

const keys = generateKeyPair();
let keyFile: string;

beforeAll(async () => {
  keyFile = join(mkdtempSync(join(tmpdir(), 'fala-key-')), 'demo.key.enc');
  writeFileSync(keyFile, await encryptSecretKey(keys.secretKey, PASSWORD));
});

async function setup() {
  const clock = { now: T };
  const issueFile = join(mkdtempSync(join(tmpdir(), 'fala-issue-')), 'issue.json');
  const signer = createSigner({ keyFile, issueFile, now: () => clock.now });
  await signer.unlock(PASSWORD);
  const sign = vi.fn(signer.sign);
  const broadcaster = createBroadcaster({ sign, toSamples: (f) => framesToSamples(f), now: () => clock.now });
  return { clock, signer, sign, broadcaster };
}

const id = (r: Awaited<ReturnType<ReturnType<typeof createBroadcaster>['prepare']>>) => (r.ok ? r.onAir.messageId : r.reason);

describe('broadcaster', () => {
  it('the audio it returns decodes to frames that verify as the region state', async () => {
    const { broadcaster } = await setup();
    const r = await broadcaster.prepare(STATE);
    if (!r.ok) throw new Error(r.reason);
    const heard = await decodeSamples(r.samples);
    expect(heard).toHaveLength(r.onAir.frames);
    const rx = new Receiver({ trustedKeys: new Map([[0, keys.publicKey]]) });
    expect(heard.map((f) => rx.push(f, T + 60)).at(-1)).toMatchObject({ kind: 'state', received: { messageId: 0, state: STATE } });
  });

  it('repeating the same state does not sign again', async () => {
    const { broadcaster, sign, clock } = await setup();
    const first = await broadcaster.prepare(STATE);
    clock.now = T + 30 * 60;
    const again = await broadcaster.prepare(structuredClone(STATE));
    expect([id(first), id(again)]).toEqual([0, 0]);
    expect(again.ok && first.ok && again.samples).toBe(first.ok && first.samples);
    expect(sign).toHaveBeenCalledTimes(1);
  });

  it('a changed state is signed with the next message ID', async () => {
    const { broadcaster } = await setup();
    expect(id(await broadcaster.prepare(STATE))).toBe(0);
    expect(id(await broadcaster.prepare({ ...STATE, alerts: [3] }))).toBe(1);
  });

  it('signs again when less than 15 minutes of validity are left', async () => {
    const { broadcaster, clock } = await setup();
    const first = await broadcaster.prepare(STATE);
    if (!first.ok) throw new Error(first.reason);
    clock.now = first.onAir.validUntil - RESIGN_BEFORE_S + 1;
    const r = await broadcaster.prepare(STATE);
    expect(r).toMatchObject({ ok: true, onAir: { messageId: 1, issuedAt: Math.floor(clock.now / 60) * 60 } });
  });

  it('a 15-minute message is signed again only in its last quarter', async () => {
    const { broadcaster, clock } = await setup();
    const first = await broadcaster.prepare(STATE, 15);
    if (!first.ok) throw new Error(first.reason);
    expect(first.onAir.validUntil).toBe(T + 15 * 60);
    expect(resignBefore(15)).toBe(225);
    clock.now = first.onAir.validUntil - 226;
    expect(id(await broadcaster.prepare(STATE, 15))).toBe(0);
    clock.now = first.onAir.validUntil - 224;
    expect(id(await broadcaster.prepare(STATE, 15))).toBe(1);
  });

  it('a 6-hour message is repeated for hours and signed again 15 minutes before it ends', async () => {
    const { broadcaster, clock, sign } = await setup();
    const first = await broadcaster.prepare(STATE, 360);
    if (!first.ok) throw new Error(first.reason);
    expect(first.onAir.validUntil).toBe(T + 6 * 3600);
    clock.now = first.onAir.validUntil - RESIGN_BEFORE_S - 1;
    expect(id(await broadcaster.prepare(STATE, 360))).toBe(0);
    clock.now = first.onAir.validUntil - RESIGN_BEFORE_S + 1;
    expect(id(await broadcaster.prepare(STATE, 360))).toBe(1);
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it('changing the validity of the same state signs a new message', async () => {
    const { broadcaster } = await setup();
    expect(id(await broadcaster.prepare(STATE, 60))).toBe(0);
    const r = await broadcaster.prepare(STATE, 360);
    expect(r).toMatchObject({ ok: true, onAir: { messageId: 1, validUntil: T + 6 * 3600 } });
  });

  it('parallel prepares of one state sign it once', async () => {
    const { broadcaster, sign } = await setup();
    const rs = await Promise.all([broadcaster.prepare(STATE), broadcaster.prepare(STATE)]);
    expect(rs.map(id)).toEqual([0, 0]);
    expect(sign).toHaveBeenCalledTimes(1);
  });

  it('after forget and lock nothing is repeated from the cache', async () => {
    const { broadcaster, signer } = await setup();
    await broadcaster.prepare(STATE);
    await broadcaster.forget();
    await signer.lock();
    expect(await broadcaster.prepare(STATE)).toMatchObject({ ok: false, reason: expect.stringContaining('zablokowany') });
  });

  it('a state the protocol rejects is reported and not cached', async () => {
    const { broadcaster } = await setup();
    expect(await broadcaster.prepare({ ...STATE, alerts: [1, 1] })).toMatchObject({ ok: false });
    expect(id(await broadcaster.prepare(STATE))).toBe(0);
  });
});
