import { fromHex } from '@fala/protocol';
import { TEST_KEY } from '@fala/protocol/testing';

type TrustedKey = { keyId: number; sender: string; publicKeyHex: string };

// MOCK: BHL-84. The SPEC test key is public and must never be trusted in the demo build.
const keys: TrustedKey[] = [{ keyId: TEST_KEY.keyId, sender: 'Klucz testowy (SPEC)', publicKeyHex: TEST_KEY.publicKeyHex }];

export const trustedKeys: ReadonlyMap<number, Uint8Array> = new Map(
  keys.map((key) => [key.keyId, fromHex(key.publicKeyHex)]),
);

export function senderName(keyId: number): string {
  return keys.find((key) => key.keyId === keyId)?.sender ?? `Klucz ${keyId}`;
}
