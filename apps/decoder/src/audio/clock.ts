import { TEST_ISSUED_AT } from '@fala/protocol/testing';

// MOCK: BHL-87. The SPEC vectors are valid only 2026-12-06 12:00–13:00 UTC, so the app clock
// starts at their issue time on launch. With real broadcasts this becomes Date.now() / 1000.
const offsetS = TEST_ISSUED_AT + 5 - Date.now() / 1000;

/** Unix seconds. */
export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000 + offsetS);
}
