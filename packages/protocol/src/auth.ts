import { bls12_381 } from '@noble/curves/bls12-381.js';

const bls = bls12_381.shortSignatures;

// Domain separation: a Fala signature never verifies under another protocol or version (THREATS T5).
const DST = 'FALA1_BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_';

export const SIGNATURE_LEN = 48;
export const FOOTER_LEN = 1 + 3 + 1 + SIGNATURE_LEN;
export const EPOCH = 1767225600; // 2026-01-01T00:00:00Z, unix seconds
export const VALIDITY_UNIT_MIN = 15;
export const CLOCK_TOLERANCE_S = 300;
const VERSION = 1;

export type Status = 'verified' | 'expired' | 'replayed' | 'unknown_sender' | 'invalid' | 'malformed';

export interface Header {
  versionType: number; // version (bits 7–4) | type (bits 3–0)
  messageId: number; // u16
}

export interface SignInput {
  keyId: number; // u8
  issuedAt: number; // unix seconds, truncated to the minute
  validMinutes: number; // rounded up to 15 min, 15..3825
}

export interface VerifyResult {
  status: Status;
  keyId?: number;
  issuedAt?: number;
  validUntil?: number;
  content?: Uint8Array;
}

export function generateKeyPair(seed?: Uint8Array): { secretKey: Uint8Array; publicKey: Uint8Array } {
  const { secretKey, publicKey } = bls.keygen(seed);
  return { secretKey, publicKey: publicKey.toBytes() };
}

// body = content ‖ footer (keyId u8 | issued u24 | validity u8 | signature 48 B)
export function sign(header: Header, content: Uint8Array, input: SignInput, secretKey: Uint8Array): Uint8Array {
  const issuedMin = Math.floor((input.issuedAt - EPOCH) / 60);
  const validity = Math.ceil(input.validMinutes / VALIDITY_UNIT_MIN);
  if (content.length === 0) throw new RangeError('content must not be empty');
  if (!isByte(header.versionType)) throw new RangeError(`versionType out of range: ${header.versionType}`);
  if (!Number.isInteger(header.messageId) || header.messageId < 0 || header.messageId > 0xffff) {
    throw new RangeError(`messageId out of range: ${header.messageId}`);
  }
  if (!Number.isInteger(input.validMinutes)) throw new RangeError(`validMinutes not an integer: ${input.validMinutes}`);
  if (!isByte(input.keyId)) throw new RangeError(`keyId out of range: ${input.keyId}`);
  if (!Number.isInteger(issuedMin) || issuedMin < 0 || issuedMin > 0xffffff) {
    throw new RangeError(`issuedAt out of range: ${input.issuedAt}`);
  }
  if (!Number.isFinite(validity) || validity < 1 || validity > 0xff) {
    throw new RangeError(`validMinutes out of range: ${input.validMinutes}`);
  }

  const body = new Uint8Array(content.length + FOOTER_LEN);
  body.set(content);
  const f = content.length;
  body[f] = input.keyId;
  body[f + 1] = issuedMin >>> 16;
  body[f + 2] = (issuedMin >>> 8) & 0xff;
  body[f + 3] = issuedMin & 0xff;
  body[f + 4] = validity;

  const msg = signedBytes(header, body.subarray(0, f + 5));
  body.set(bls.Signature.toBytes(bls.sign(bls.hash(msg, DST), secretKey)), f + 5);
  return body;
}

export function verify(
  header: Header,
  body: Uint8Array,
  trustedKeys: ReadonlyMap<number, Uint8Array>,
  now: number,
  seen?: Map<string, number>,
): VerifyResult {
  if (seen) {
    for (const [k, until] of seen) if (now > until + CLOCK_TOLERANCE_S) seen.delete(k);
  }
  if (body.length <= FOOTER_LEN || header.versionType >> 4 !== VERSION) return { status: 'malformed' };
  const f = body.length - FOOTER_LEN;
  const keyId = body[f];
  const issuedAt = EPOCH + ((body[f + 1] << 16) | (body[f + 2] << 8) | body[f + 3]) * 60;
  const validity = body[f + 4];
  if (validity === 0) return { status: 'malformed' };
  const validUntil = issuedAt + validity * VALIDITY_UNIT_MIN * 60;
  const meta = { keyId, issuedAt, validUntil };

  const publicKey = trustedKeys.get(keyId);
  if (!publicKey) return { status: 'unknown_sender', ...meta };

  let ok = false;
  try {
    const msg = signedBytes(header, body.subarray(0, f + 5));
    ok = bls.verify(body.subarray(f + 5), bls.hash(msg, DST), publicKey);
  } catch {
    // malformed point encoding: treat as a forged signature
  }
  if (!ok) return { status: 'invalid', ...meta };

  if (now < issuedAt - CLOCK_TOLERANCE_S) return { status: 'invalid', ...meta };
  if (now > validUntil + CLOCK_TOLERANCE_S) return { status: 'expired', ...meta };

  const content = body.slice(0, f);
  const key = `${keyId}:${header.messageId}:${issuedAt}`;
  if (seen?.has(key)) return { status: 'replayed', ...meta, content };
  seen?.set(key, validUntil);
  return { status: 'verified', ...meta, content };
}

// signed = versionType u8 ‖ messageId u16 ‖ content ‖ keyId ‖ issued ‖ validity
// Frame nr | count is deliberately NOT signed (see SPEC.md).
function signedBytes(header: Header, contentAndMeta: Uint8Array): Uint8Array {
  const out = new Uint8Array(3 + contentAndMeta.length);
  out[0] = header.versionType & 0xff;
  out[1] = (header.messageId >>> 8) & 0xff;
  out[2] = header.messageId & 0xff;
  out.set(contentAndMeta, 3);
  return out;
}

function isByte(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= 0xff;
}
