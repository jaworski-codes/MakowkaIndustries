// SPEC.md test vectors, for tests and decoder/encoder mocks.
// The test key is public: never put it on the demo trust list.

export const TEST_KEY = {
  keyId: 0,
  secretKeyHex: '1beb01a0db17ad14f6f9daa88f841ac34ab82e5c526fd3c585a4cbd32c2d2e30',
  publicKeyHex:
    'a41b9c34d6b5ec2a5b5d59fc08119e65a6abc2a885688d233106856dcc79a905e9c483006140f18c831c3039a97f3aca' +
    '0e1106a454c3a19321c01a99080e6c8cb255f5b97f12cf0aef7d0e58199c622d4dfe09e6775cf93928c0a7def1076e6d',
};

/** Issue time of vectors 2–4 (2026-12-06T12:00:00Z); all are valid for 60 min. */
export const TEST_ISSUED_AT = 1796558400;

export const TEST_CENTER = { lat: 52.2297, lon: 21.0122 };

export const TEST_VECTORS = {
  v2: {
    messageId: 0x0001,
    content: '4a48410ef12700020401040201023f8810a005f381c83ffc',
    frames: [
      '110001114a48410ef12700020401040201023f8810a005f381c83ffc000775b00498b198b1fbcd2296a4f659a19efa18f67fbfb9ea37736be007276d64485f17e671db552f13c973d068c13d833f2a5be4',
    ],
  },
  v3: {
    messageId: 0x0002,
    content:
      '4a48410ef1270004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc',
    frames: [
      '110002124a48410ef1270004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc',
      '11000222000775b00480ae464a50f97ac7c713e29baeeea7e664e9545b6fada0859230575fb6e8470ba13d1e2335519bd8878d7523e66492fc',
    ],
  },
  v4: {
    messageId: 0x0003,
    content: '4a48410ef127001203020401040104f6afb0078fb009605af7e06e090000fa3ffc',
    frames: [
      '110003114a48410ef127001203020401040104f6afb0078fb009605af7e06e090000fa3ffc000775b004ad1aaf735ab1f2f735558b04b3ef151ec98c13bf70993936a94e01e75ec927acf288837f93919e445cdf9d644a38c581',
    ],
  },
} as const;

export function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(2 * i, 2 * i + 2), 16);
  return out;
}
