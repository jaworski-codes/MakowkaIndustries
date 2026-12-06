import { fromHex } from '@fala/protocol';
import { TEST_KEY } from '@fala/protocol/testing';

type TrustedKey = { keyId: number; sender: string; publicKeyHex: string };

const keys: TrustedKey[] = [
  {
    keyId: 0,
    sender: 'Centrum Zarządzania Kryzysowego',
    publicKeyHex:
      '92d2775385a8dfd4b9bbe88335a1e8276b0dc044634267ea2e8b13c07d7c5c8f0569e47900c193e07ac4b607d7b0b92d' +
      '085812f8911a0168075a18d0a02cb8cc90436492eaa81384c00bce8eeaba59aaa3f76dc7be806977035e1685a929c8f8',
  },
];

// The SPEC test key's secret is public: trusting it would let anyone forge a verified message.
if (keys.some((key) => key.publicKeyHex.toLowerCase() === TEST_KEY.publicKeyHex.toLowerCase())) {
  throw new Error('SPEC test key must not be trusted');
}

export const trustedKeys: ReadonlyMap<number, Uint8Array> = new Map(
  keys.map((key) => [key.keyId, fromHex(key.publicKeyHex)]),
);

export function senderName(keyId: number): string {
  return keys.find((key) => key.keyId === keyId)?.sender ?? `Klucz ${keyId}`;
}
