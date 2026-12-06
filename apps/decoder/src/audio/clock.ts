import { TEST_ISSUED_AT } from '@fala/protocol/testing';

// MOCK: BHL-84. Until the encoder signs with the demo key, the laptop plays SPEC vectors, which are valid
// only 2026-12-06 12:00–13:00 UTC, so the app clock starts at their issue time on launch.
const offsetS = TEST_ISSUED_AT + 5 - Date.now() / 1000;

/** Unix seconds. */
export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000 + offsetS);
}
