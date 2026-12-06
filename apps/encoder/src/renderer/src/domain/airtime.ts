import { FOOTER_LEN, VERSION_TYPE_STATE, encodeState, splitFrames, type RegionState } from '@fala/protocol';

// Measured with ggwave audible-fastest (SPEC "Czas nadania"), not part of the protocol.
export const FRAME_FIXED_S = 0.9;
export const SECONDS_PER_BYTE = 0.033;
export const FRAME_GAP_S = 0.1;
// Our choice: SPEC loops until the state changes; 2 repetitions give ≥ 99% reception at ~6% frame loss.
export const DEFAULT_REPEATS = 2;

export type Estimate = { contentBytes: number; airBytes: number; frames: number; seconds: number };

export function estimate(state: RegionState): Estimate {
  const content = encodeState(state);
  const frames = splitFrames({ versionType: VERSION_TYPE_STATE, messageId: 0 }, new Uint8Array(content.length + FOOTER_LEN));
  const airBytes = frames.reduce((sum, f) => sum + f.length, 0);
  const seconds = FRAME_FIXED_S * frames.length + SECONDS_PER_BYTE * airBytes + FRAME_GAP_S * (frames.length - 1);
  return { contentBytes: content.length, airBytes, frames: frames.length, seconds: Math.round(seconds * 10) / 10 };
}

/** False when the state does not fit in the 15 frames a message may have. */
export function fitsOnAir(state: RegionState): boolean {
  try {
    estimate(state);
    return true;
  } catch {
    return false;
  }
}
