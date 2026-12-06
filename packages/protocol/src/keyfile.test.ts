import { describe, expect, it } from 'vitest';
import { generateKeyPair, sign, verify } from './auth';
import { decryptSecretKey, encryptSecretKey, KEY_FILE_LEN } from './keyfile';

describe('encrypted key file', () => {
  const { secretKey, publicKey } = generateKeyPair();

  it('round trip: decrypted key signs a message that verifies', async () => {
    const file = await encryptSecretKey(secretKey, 'correct horse');
    expect(file.length).toBe(KEY_FILE_LEN);
    const sk = await decryptSecretKey(file, 'correct horse');
    const header = { versionType: 0x11, messageId: 1 };
    const body = sign(header, Uint8Array.of(1), { keyId: 0, issuedAt: 1796558400, validMinutes: 60 }, sk);
    expect(verify(header, body, new Map([[0, publicKey]]), 1796558400).status).toBe('verified');
  });

  it('wrong password, tampered byte or wrong length → error, never a key', async () => {
    const file = await encryptSecretKey(secretKey, 'correct horse');
    await expect(decryptSecretKey(file, 'wrong')).rejects.toThrow('wrong password');
    for (const i of [1, 20, KEY_FILE_LEN - 1]) {
      const bad = file.slice();
      bad[i] ^= 1;
      await expect(decryptSecretKey(bad, 'correct horse')).rejects.toThrow();
    }
    await expect(decryptSecretKey(file.subarray(1), 'correct horse')).rejects.toThrow('not a Fala key file');
  });

  it('never stores the secret key in plain text', async () => {
    const file = await encryptSecretKey(secretKey, 'correct horse');
    const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    expect(hex(file)).not.toContain(hex(secretKey));
  });
});
