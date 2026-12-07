import type { Header } from './auth';

export const FRAME_HEADER_LEN = 4;
export const FRAME_DATA_MAX = 136;
export const FRAME_MAX = FRAME_HEADER_LEN + FRAME_DATA_MAX;
export const MAX_FRAMES = 15;
export const VERSION = 1;
export const TYPE_STATE = 1;
export const VERSION_TYPE_STATE = (VERSION << 4) | TYPE_STATE;

export interface Frame {
  header: Header;
  nr: number; // 1..count
  count: number; // 1..15
  data: Uint8Array;
}

export type FrameReject =
  | 'too_short'
  | 'too_long'
  | 'unknown_version'
  | 'unknown_type'
  | 'bad_numbering'
  | 'short_middle_frame';

/** Cuts `content ‖ footer` into frames: 136 B chunks, last one shorter and not padded. */
export function splitFrames(header: Header, body: Uint8Array): Uint8Array[] {
  const count = Math.ceil(body.length / FRAME_DATA_MAX);
  if (count < 1 || count > MAX_FRAMES) throw new RangeError(`message needs ${count} frames, allowed 1..${MAX_FRAMES}`);
  const frames: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const data = body.subarray(i * FRAME_DATA_MAX, (i + 1) * FRAME_DATA_MAX);
    const f = new Uint8Array(FRAME_HEADER_LEN + data.length);
    f[0] = header.versionType;
    f[1] = header.messageId >> 8;
    f[2] = header.messageId & 0xff;
    f[3] = ((i + 1) << 4) | count;
    f.set(data, FRAME_HEADER_LEN);
    frames.push(f);
  }
  return frames;
}

/** Never throws (SPEC "Receiving" step 1). */
export function parseFrame(b: Uint8Array): { ok: true; frame: Frame } | { ok: false; reason: FrameReject } {
  if (b.length < FRAME_HEADER_LEN + 1) return { ok: false, reason: 'too_short' };
  if (b.length > FRAME_MAX) return { ok: false, reason: 'too_long' };
  if (b[0] >> 4 !== VERSION) return { ok: false, reason: 'unknown_version' };
  if ((b[0] & 0x0f) !== TYPE_STATE) return { ok: false, reason: 'unknown_type' };
  const nr = b[3] >> 4;
  const count = b[3] & 0x0f;
  if (nr === 0 || count === 0 || nr > count) return { ok: false, reason: 'bad_numbering' };
  const data = b.slice(FRAME_HEADER_LEN);
  if (nr < count && data.length !== FRAME_DATA_MAX) return { ok: false, reason: 'short_middle_frame' };
  return { ok: true, frame: { header: { versionType: b[0], messageId: (b[1] << 8) | b[2] }, nr, count, data } };
}
