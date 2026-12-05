// MOCK: BHL-58 — stands in for the STAN codec in packages/protocol. Sizes and airtime follow SPEC.md exactly;
// the frames carry zero bytes and the audio is a placeholder tone. Swap `encodeState` and `playOnce` when the codec lands.
import { FOOTER_LEN } from '@fala/protocol';
import type { RegionState } from './state';
import {
  ALERT_LEN,
  FRAME_DATA_MAX,
  FRAME_FIXED_S,
  FRAME_GAP_S,
  FRAME_HEADER_LEN,
  POINT_LEN,
  SECONDS_PER_BYTE,
  STATE_HEADER_LEN,
} from './spec';

export type Estimate = { contentBytes: number; airBytes: number; frames: number; seconds: number };

export type EncodedMessage = { messageId: number; frames: Uint8Array[]; estimate: Estimate };

export function contentLength(state: RegionState): number {
  return STATE_HEADER_LEN + ALERT_LEN * state.alerts.length + POINT_LEN * state.points.length;
}

/** Frame sizes on air: the message `content ‖ footer` cut into 136 B chunks, each with a 4 B header. */
function frameSizes(contentBytes: number): number[] {
  const body = contentBytes + FOOTER_LEN;
  const count = Math.ceil(body / FRAME_DATA_MAX);
  return Array.from({ length: count }, (_, i) => FRAME_HEADER_LEN + Math.min(FRAME_DATA_MAX, body - i * FRAME_DATA_MAX));
}

export function estimate(state: RegionState): Estimate {
  const contentBytes = contentLength(state);
  const sizes = frameSizes(contentBytes);
  const airtime = sizes.reduce((sum, bytes) => sum + FRAME_FIXED_S + SECONDS_PER_BYTE * bytes, 0) + FRAME_GAP_S * (sizes.length - 1);
  return {
    contentBytes,
    airBytes: sizes.reduce((a, b) => a + b, 0),
    frames: sizes.length,
    seconds: Math.round(airtime * 10) / 10,
  };
}

export function encodeState(state: RegionState, messageId: number): EncodedMessage {
  const est = estimate(state);
  return { messageId, frames: frameSizes(est.contentBytes).map((size) => new Uint8Array(size)), estimate: est };
}

/** Plays the message `repeats` times back to back; phones assemble frames across repetitions. Returns a stop function. */
export function startBroadcast(
  message: EncodedMessage,
  repeats: number,
  onProgress: (repeat: number, fraction: number) => void,
  onDone: () => void,
): () => void {
  const ctx = new AudioContext();
  let stopped = false;
  const stop = () => {
    stopped = true;
    if (ctx.state !== 'closed') void ctx.close();
  };
  void (async () => {
    for (let repeat = 1; repeat <= repeats && !stopped; repeat++) {
      await playOnce(ctx, message.estimate.seconds, (fraction) => !stopped && onProgress(repeat, fraction), () => stopped);
      await new Promise((r) => setTimeout(r, FRAME_GAP_S * 1000));
    }
    if (!stopped) {
      stop();
      onDone();
    }
  })();
  return stop;
}

async function playOnce(ctx: AudioContext, seconds: number, onProgress: (f: number) => void, isStopped: () => boolean) {
  const toneLength = 0.08;
  const start = ctx.currentTime + 0.02;
  const gain = ctx.createGain();
  gain.gain.value = 0.06;
  gain.connect(ctx.destination);
  for (let i = 0; i < Math.floor(seconds / toneLength); i++) {
    const osc = ctx.createOscillator();
    osc.frequency.value = 1800 + ((i * 7919) % 16) * 120;
    osc.connect(gain);
    osc.start(start + i * toneLength);
    osc.stop(start + (i + 1) * toneLength - 0.005);
  }
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const fraction = Math.min(1, (performance.now() - t0) / 1000 / seconds);
      onProgress(fraction);
      if (fraction >= 1 || isStopped()) resolve();
      else requestAnimationFrame(tick);
    };
    tick();
  });
}
