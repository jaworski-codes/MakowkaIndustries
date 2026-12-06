import { fromHex } from '../../packages/protocol/src/hex.ts';
import { TEST_VECTORS } from '../../packages/protocol/src/testVectors.ts';

// One pass = SPEC vectors 2–4: 4 frames (81/140/57/90 B), messages of 1 and 2 frames.
export const PASS_HEX: string[] = [TEST_VECTORS.v2, TEST_VECTORS.v3, TEST_VECTORS.v4].flatMap((v) => v.frames);
export const PASS: Uint8Array[] = PASS_HEX.map((h) => fromHex(h));
export const PASS_GAP_S = 1;
