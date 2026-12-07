import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Receiver, encryptSecretKey, fromHex, generateKeyPair, quantizeCenter, type RegionState } from '@fala/protocol';
import { TEST_KEY } from '@fala/protocol/testing';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_VALID_MINUTES as CONSOLE_DEFAULT, VALIDITY_OPTIONS } from '../renderer/src/domain/validity';
import { DEFAULT_VALID_MINUTES, VALIDITY_MINUTES, createSigner } from './signer';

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
    const { signer, clock, issueFile } = setup();
    await signer.unlock(PASSWORD);
    await signer.sign(STATE);
    clock.now = T - 400;
    const r = await signer.sign(STATE);
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining('Zegar') });
    expect(r.ok === false && r.reason).toContain(issueFile);
  });

  it('parallel signs get distinct message IDs', async () => {
    const { signer, issueFile } = setup();
    await signer.unlock(PASSWORD);
    const [a, b] = await Promise.all([signer.sign(STATE), signer.sign({ ...STATE, alerts: [3] })]);
    expect([a, b].map((r) => r.ok && r.messageId)).toEqual([0, 1]);
    expect(JSON.parse(readFileSync(issueFile, 'utf8'))).toMatchObject({ messageId: 1 });
  });

  it('a failed unlock locks a key that was unlocked before', async () => {
    const { signer } = setup();
    await signer.unlock(PASSWORD);
    expect(await signer.unlock('wrong password!!')).toMatchObject({ ok: false });
    expect(signer.isUnlocked()).toBe(false);
    expect(await signer.sign(STATE)).toMatchObject({ ok: false });
  });

  it('refuses the public SPEC test key', async () => {
    const testKeyFile = join(mkdtempSync(join(tmpdir(), 'fala-key-')), 'test.key.enc');
    writeFileSync(testKeyFile, await encryptSecretKey(fromHex(TEST_KEY.secretKeyHex), PASSWORD));
    const signer = createSigner({ keyFile: testKeyFile, issueFile: join(tmpdir(), 'unused.json') });
    expect(await signer.unlock(PASSWORD)).toMatchObject({ ok: false, reason: expect.stringContaining('testowy') });
    expect(signer.isUnlocked()).toBe(false);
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

  it('a forged key is rejected by phones and leaves the counter alone', async () => {
    const { signer, issueFile } = setup();
    await signer.unlock(PASSWORD);
    await signer.sign(STATE);
    expect(await signer.setForged(true)).toBe(true);
    const forged = await signer.sign({ ...STATE, alerts: [3] });
    if (!forged.ok) throw new Error(forged.reason);
    expect(forged).toMatchObject({ forged: true, messageId: 1 });
    expect(receive(forged.frames, T + 60)).toEqual({ kind: 'rejected', status: 'invalid' });
    expect(JSON.parse(readFileSync(issueFile, 'utf8'))).toMatchObject({ messageId: 0 });

    expect(await signer.setForged(false)).toBe(false);
    const real = await signer.sign({ ...STATE, alerts: [3] });
    if (!real.ok) throw new Error(real.reason);
    expect(real).toMatchObject({ forged: false, messageId: 1 });
    expect(receive(real.frames, T + 60)).toMatchObject({ kind: 'state', received: { messageId: 1 } });
  });

  it('the forged key needs an unlocked key and is dropped on lock and unlock', async () => {
    const { signer } = setup();
    expect(await signer.setForged(true)).toBe(false);
    await signer.unlock(PASSWORD);
    await signer.setForged(true);
    await signer.lock();
    expect(signer.isForged()).toBe(false);
    await signer.unlock(PASSWORD);
    await signer.setForged(true);
    await signer.unlock(PASSWORD);
    expect(signer.isForged()).toBe(false);
  });

  it.each(VALIDITY_MINUTES)('signs with %i minutes of validity that the phone accepts until it ends', async (minutes) => {
    const { signer } = setup();
    await signer.unlock(PASSWORD);
    const r = await signer.sign(STATE, minutes);
    if (!r.ok) throw new Error(r.reason);
    expect(r.validUntil).toBe(T + minutes * 60);
    expect(receive(r.frames, T + minutes * 60 - 60)).toMatchObject({ kind: 'state' });
    // SPEC "Receiving" step 5: expired only after validity + 300 s of clock tolerance.
    expect(receive(r.frames, T + minutes * 60 + 301)).not.toMatchObject({ kind: 'state' });
  });

  it('refuses a validity outside the list without using up a message ID', async () => {
    const { signer } = setup();
    await signer.unlock(PASSWORD);
    expect(await signer.sign(STATE, 24 * 60 as never)).toMatchObject({ ok: false, reason: expect.stringContaining('ważność') });
    expect(await signer.sign(STATE)).toMatchObject({ ok: true, messageId: 0 });
  });

  it('the console offers exactly the validity values and default main uses', () => {
    expect(VALIDITY_OPTIONS.map((o) => o.minutes)).toEqual([...VALIDITY_MINUTES]);
    expect(CONSOLE_DEFAULT).toBe(DEFAULT_VALID_MINUTES);
  });

  it('lock forgets the key', async () => {
    const { signer } = setup();
    await signer.unlock(PASSWORD);
    await signer.lock();
    expect(await signer.sign(STATE)).toMatchObject({ ok: false, reason: expect.stringContaining('zablokowany') });
  });
});
