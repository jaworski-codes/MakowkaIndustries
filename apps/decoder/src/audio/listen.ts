import { fromHex } from '@fala/protocol';
import { TEST_VECTORS } from '@fala/protocol/testing';

export type FrameListener = (frame: Uint8Array) => void;

// MOCK: BHL-87. Replays SPEC vectors instead of decoding ggwave from the microphone:
// vector 2, then vector 3 with frames in order 2, 1, a garbage frame, then vector 4 (drops 3 alerts).
const script: { afterMs: number; hex: string }[] = [
  { afterMs: 2000, hex: TEST_VECTORS.v2.frames[0] },
  { afterMs: 6000, hex: TEST_VECTORS.v3.frames[1] },
  { afterMs: 9000, hex: TEST_VECTORS.v3.frames[0] },
  { afterMs: 11000, hex: 'deadbeef' },
  { afterMs: 16000, hex: TEST_VECTORS.v4.frames[0] },
];

/** Calls `onFrame` with the bytes of every ggwave transmission heard. Returns a function that stops listening. */
export function listen(onFrame: FrameListener): () => void {
  const timers = script.map(({ afterMs, hex }) => setTimeout(() => onFrame(fromHex(hex)), afterMs));
  return () => timers.forEach(clearTimeout);
}
