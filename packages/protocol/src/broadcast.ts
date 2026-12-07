import { sign, type SignInput } from './auth';
import { encodeState, type RegionState } from './content';
import { VERSION_TYPE_STATE, splitFrames } from './frame';

/**
 * Region state → signed frames, ready for ggwave (one frame per transmission).
 * `messageId` comes from the encoder's per-key counter (SPEC "Broadcasting"). Throws RangeError on sender errors.
 */
export function buildBroadcast(
  state: RegionState,
  messageId: number,
  input: SignInput,
  secretKey: Uint8Array,
): Uint8Array[] {
  const header = { versionType: VERSION_TYPE_STATE, messageId };
  return splitFrames(header, sign(header, encodeState(state), input, secretKey));
}
