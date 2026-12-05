import { describe, expect, it } from 'vitest';
import { toHex } from './hex';

describe('toHex', () => {
  it('encodes bytes as lowercase, zero-padded hex', () => {
    expect(toHex(new Uint8Array([0x00, 0x0f, 0xfa, 0xff]))).toBe('000ffaff');
  });

  it('returns an empty string for no bytes', () => {
    expect(toHex(new Uint8Array())).toBe('');
  });
});
