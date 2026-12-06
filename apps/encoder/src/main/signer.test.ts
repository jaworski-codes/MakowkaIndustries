import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Receiver, encryptSecretKey, generateKeyPair, quantizeCenter, type RegionState } from '@fala/protocol';
import { beforeAll, describe, expect, it } from 'vitest';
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

function setup(now = T) {
  const issueFile = join(mkdtempSync(join(tmpdir(), 'fala-issue-')), 'issue.json');
  const clock = { now };
  return { issueFile, clock, signer: createSigner({ keyFile, issueFile, now: () => clock.now }) };
}

function receive(frames: Uint8Array[], now: number) {
  const rx = new Receiver({ trustedKeys: new Map([[0, keys.publicKey]]) });
  return frames.map((f) => rx.push(f, now)).at(-1);
}

describe('signer', () => {
  it('signs a region state that verifies with the demo public key', async () => {
    const { signer } = setup();
    expect(await signer.unlock(PASSWORD)).toEqual({ ok: true });
    const r = await signer.sign(STATE);
    if (!r.ok) throw new Error(r.reason);
    expect(r).toMatchObject({ messageId: 0, issuedAt: T, validUntil: T + 3600 });
    expect(receive(r.frames, T + 60)).toMatchObject({ kind: 'state', received: { keyId: 0, messageId: 0, state: { alerts: [1, 2] } } });
  });

  it('a wrong password leaves the key locked and signs nothing', async () => {
    const { signer, issueFile } = setup();
    expect(await signer.unlock('wrong password!!')).toMatchObject({ ok: false });
    expect(signer.isUnlocked()).toBe(false);
    expect(await signer.sign(STATE)).toMatchObject({ ok: false });
    expect(() => readFileSync(issueFile)).toThrow();
  });

  it('a missing key file is reported', async () => {
    const signer = createSigner({ keyFile: join(tmpdir(), 'no-such-fala.key.enc'), issueFile: join(tmpdir(), 'x.json') });
    expect(await signer.unlock(PASSWORD)).toMatchObject({ ok: false, reason: expect.stringContaining('Brak pliku') });
  });

  it('the counter survives a restart and the issue time never goes back', async () => {
    const first = setup();
    await first.signer.unlock(PASSWORD);
    await first.signer.sign(STATE);

    const restarted = createSigner({ keyFile, issueFile: first.issueFile, now: () => T - 120 });
    await restarted.unlock(PASSWORD);
    const r = await restarted.sign(STATE);
    expect(r).toMatchObject({ ok: true, messageId: 1, issuedAt: T, clockBehind: true });
    expect(JSON.parse(readFileSync(first.issueFile, 'utf8'))).toEqual({ messageId: 1, issuedAt: T });
  });

  it('refuses to sign when the clock went back more than 300 s', async () => {
    const { signer, clock } = setup();
    await signer.unlock(PASSWORD);
    await signer.sign(STATE);
    clock.now = T - 400;
    expect(await signer.sign(STATE)).toMatchObject({ ok: false, reason: expect.stringContaining('Zegar') });
  });

  it('refuses to sign over a corrupted counter file', async () => {
    const { signer, issueFile } = setup();
    writeFileSync(issueFile, '{"messageId":');
    await signer.unlock(PASSWORD);
    expect(await signer.sign(STATE)).toMatchObject({ ok: false, reason: expect.stringContaining('uszkodzony') });
  });

  it('rejects a state the protocol cannot encode', async () => {
    const { signer } = setup();
    await signer.unlock(PASSWORD);
    expect(await signer.sign({ ...STATE, alerts: [1, 1] })).toMatchObject({ ok: false });
  });

  it('lock forgets the key', async () => {
    const { signer } = setup();
    await signer.unlock(PASSWORD);
    signer.lock();
    expect(await signer.sign(STATE)).toMatchObject({ ok: false, reason: expect.stringContaining('zablokowany') });
  });
});
