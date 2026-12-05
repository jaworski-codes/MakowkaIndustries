import { describe, expect, it } from 'vitest';
import { FOOTER_LEN, generateKeyPair, sign, verify, type Header } from './auth';
import { toHex } from './hex';

const fromHex = (h: string) => Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16)));

// SPEC.md, test vector 1. The test key is public: never put it on the demo trust list.
const V = {
  secretKey: fromHex('1beb01a0db17ad14f6f9daa88f841ac34ab82e5c526fd3c585a4cbd32c2d2e30'),
  publicKey: fromHex(
    'a41b9c34d6b5ec2a5b5d59fc08119e65a6abc2a885688d233106856dcc79a905e9c483006140f18c831c3039a97f3aca' +
      '0e1106a454c3a19321c01a99080e6c8cb255f5b97f12cf0aef7d0e58199c622d4dfe09e6775cf93928c0a7def1076e6d',
  ),
  header: { versionType: 0x11, messageId: 0x1234 } as Header,
  content: fromHex('018301002a'),
  body: fromHex(
    '018301002a' + '00' + '0775b0' + '04' +
      'a096604dcd7b4bd9332c60b2da8a9aa5164266711f41437dac521d36b729854dde38b6716f576c8f6e5467f6b81aa2b8',
  ),
  issuedAt: 1796558400, // 2026-12-06T12:00:00Z
};
const trusted = new Map([[0, V.publicKey]]);
const status = (body: Uint8Array = V.body, header = V.header, now = V.issuedAt, keys = trusted, seen?: Map<string, number>) =>
  verify(header, body, keys, now, seen).status;

describe('test vector 1', () => {
  it('derives the public key from the seed', () => {
    expect(toHex(generateKeyPair(Uint8Array.from({ length: 48 }, (_, i) => i)).publicKey)).toBe(toHex(V.publicKey));
  });

  it('sign() reproduces the vector byte for byte', () => {
    const body = sign(V.header, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 60 }, V.secretKey);
    expect(toHex(body)).toBe(toHex(V.body));
  });

  it('verifies and returns the content and validity window', () => {
    expect(verify(V.header, V.body, trusted, V.issuedAt)).toEqual({
      status: 'verified',
      keyId: 0,
      issuedAt: V.issuedAt,
      validUntil: V.issuedAt + 3600,
      content: V.content,
    });
  });

  it('security overhead is 53 bytes', () => {
    expect(FOOTER_LEN).toBe(53);
    expect(V.body.length - V.content.length).toBe(53);
  });
});

describe('attacks (THREATS.md)', () => {
  it('T1 forgery: a key not on the trust list signs under a trusted key id → invalid', () => {
    const attacker = generateKeyPair();
    const forged = sign(V.header, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 60 }, attacker.secretKey);
    expect(status(forged)).toBe('invalid');
  });

  it('T2 tampering: every flipped bit in content, footer or signed header → invalid (SPEC exceptions)', () => {
    const keyIdAt = V.content.length;
    const validityAt = V.content.length + 4;
    for (let i = 0; i < V.body.length; i++) {
      for (let bit = 0; bit < 8; bit++) {
        const c = V.body.slice();
        c[i] ^= 1 << bit;
        const expected = i === keyIdAt ? 'unknown_sender' : c[i] === 0 && i === validityAt ? 'malformed' : 'invalid';
        expect(status(c), `byte ${i} bit ${bit}`).toBe(expected);
      }
    }
    for (let bit = 0; bit < 4; bit++) expect(status(V.body, { ...V.header, versionType: 0x11 ^ (1 << bit) })).toBe('invalid');
    for (let bit = 0; bit < 16; bit++) expect(status(V.body, { ...V.header, messageId: 0x1234 ^ (1 << bit) })).toBe('invalid');
    }, 30_000); // ~480 BLS verifications, close to vitest's 5 s default

  it('T3 replay after expiry (with clock tolerance) → expired', () => {
    expect(status(V.body, V.header, V.issuedAt + 3600 + 300)).toBe('verified');
    expect(status(V.body, V.header, V.issuedAt + 3600 + 301)).toBe('expired');
  });

  it('T4 replay within validity → replayed, never a second alarm', () => {
    const seen = new Map<string, number>();
    expect(status(V.body, V.header, V.issuedAt, trusted, seen)).toBe('verified');
    expect(status(V.body, V.header, V.issuedAt + 60, trusted, seen)).toBe('replayed');
  });

  it('seen drops entries once they would be expired, so it does not grow forever', () => {
    const seen = new Map<string, number>();
    status(V.body, V.header, V.issuedAt, trusted, seen);
    expect(seen.size).toBe(1);
    verify(V.header, new Uint8Array(0), trusted, V.issuedAt + 3600 + 301, seen);
    expect(seen.size).toBe(0);
  });

  it('T5 cross-protocol: the same key signing the same bytes without the Fala DST → invalid', async () => {
    const { bls12_381 } = await import('@noble/curves/bls12-381.js');
    const b = bls12_381.shortSignatures;
    const signed = Uint8Array.of(0x11, 0x12, 0x34, ...V.body.subarray(0, V.body.length - 48));
    const foreign = b.Signature.toBytes(b.sign(b.hash(signed), V.secretKey));
    const body = V.body.slice();
    body.set(foreign, body.length - 48);
    expect(status(body)).toBe('invalid');
  });

  it('T6 unknown key id → unknown_sender', () => {
    expect(status(V.body, V.header, V.issuedAt, new Map([[1, V.publicKey]]))).toBe('unknown_sender');
  });

  it('T7 issued time in the future (beyond tolerance) → invalid', () => {
    expect(status(V.body, V.header, V.issuedAt - 300)).toBe('verified');
    expect(status(V.body, V.header, V.issuedAt - 301)).toBe('invalid');
  });

  it('T8 garbage from the microphone never throws', () => {
    expect(status(new Uint8Array(0))).toBe('malformed');
    expect(status(new Uint8Array(52))).toBe('malformed');
    expect(status(V.body.subarray(V.content.length))).toBe('malformed'); // footer only, no content
    expect(status(V.body, { ...V.header, versionType: 0x21 })).toBe('malformed');
    const zeroValidity = V.body.slice();
    zeroValidity[V.content.length + 4] = 0;
    expect(status(zeroValidity)).toBe('malformed');
    const badPoint = V.body.slice();
    badPoint.fill(0xff, badPoint.length - 48);
    expect(status(badPoint)).toBe('invalid');
    let x = 1;
    for (let n = 0; n < 50; n++) {
      const junk = Uint8Array.from({ length: 53 + n }, () => (x = (x * 1103515245 + 12345) >>> 0) >>> 24);
      junk[junk.length - 53] = 0; // trusted key id, so junk reaches the signature check
      junk[junk.length - 49] = 1;
      expect(() => verify(V.header, junk, trusted, V.issuedAt)).not.toThrow();
    }
  });
});

describe('sign() input validation', () => {
  const sk = V.secretKey;
  it('rejects out-of-range fields instead of silently truncating', () => {
    expect(() => sign(V.header, new Uint8Array(0), { keyId: 0, issuedAt: V.issuedAt, validMinutes: 60 }, sk)).toThrow();
    expect(() => sign(V.header, V.content, { keyId: 256, issuedAt: V.issuedAt, validMinutes: 60 }, sk)).toThrow();
    expect(() => sign(V.header, V.content, { keyId: 0, issuedAt: 0, validMinutes: 60 }, sk)).toThrow();
    expect(() => sign(V.header, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 0 }, sk)).toThrow();
    expect(() => sign(V.header, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 3826 }, sk)).toThrow();
    expect(() => sign(V.header, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 0.5 }, sk)).toThrow();
    expect(() => sign({ ...V.header, messageId: 0x10000 }, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 60 }, sk)).toThrow();
    expect(() => sign({ ...V.header, versionType: 0x100 }, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 60 }, sk)).toThrow();
  });

  it('rounds validity up to 15-minute units', () => {
    const body = sign(V.header, V.content, { keyId: 0, issuedAt: V.issuedAt, validMinutes: 16 }, sk);
    expect(verify(V.header, body, trusted, V.issuedAt).validUntil).toBe(V.issuedAt + 30 * 60);
  });
});
