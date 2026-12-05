import factory, { type GGWave } from 'ggwave';

export const SAMPLE_RATE = 48_000;
export type Mode = 'normal' | 'fast' | 'fastest';

const TARGET_PEAK = 10 ** (-3 / 20); // −3 dBFS (T8)
const FRAME_GAP_S = 0.3;
const REPEAT_GAP_S = 1.0;

let ready: Promise<{ gg: GGWave; instance: number; samplesPerFrame: number }> | undefined;

function ggwave() {
  ready ??= factory({ print: () => {}, printErr: () => {} }).then((gg) => {
    const p = gg.getDefaultParameters();
    p.sampleRateInp = SAMPLE_RATE;
    p.sampleRateOut = SAMPLE_RATE;
    p.sampleFormatInp = gg.SampleFormat.GGWAVE_SAMPLE_FORMAT_F32;
    p.sampleFormatOut = gg.SampleFormat.GGWAVE_SAMPLE_FORMAT_F32;
    gg.disableLog();
    return { gg, instance: gg.init(p), samplesPerFrame: p.samplesPerFrame };
  });
  return ready;
}

function protocolId(gg: GGWave, mode: Mode) {
  const P = gg.ProtocolId;
  return { normal: P.GGWAVE_PROTOCOL_AUDIBLE_NORMAL, fast: P.GGWAVE_PROTOCOL_AUDIBLE_FAST, fastest: P.GGWAVE_PROTOCOL_AUDIBLE_FASTEST }[mode];
}

export async function encodeFrame(frame: Uint8Array, mode: Mode): Promise<Float32Array> {
  if (frame.length > 140) throw new Error(`frame is ${frame.length} B, ggwave max is 140 B`);
  const { gg, instance } = await ggwave();
  const raw = gg.encode(instance, frame, protocolId(gg, mode), 50);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}

/** All frames in order, the whole sequence `repeat` times, normalised to −3 dBFS. */
export async function encodeMessage(frames: Uint8Array[], mode: Mode, repeat: number): Promise<Float32Array> {
  const tones = await Promise.all(frames.map((f) => encodeFrame(f, mode)));
  const frameGap = Math.round(FRAME_GAP_S * SAMPLE_RATE);
  const repeatGap = Math.round(REPEAT_GAP_S * SAMPLE_RATE);
  const once = tones.reduce((n, t) => n + t.length, 0) + frameGap * (tones.length - 1);
  const out = new Float32Array(once * repeat + repeatGap * (repeat - 1));
  let pos = 0;
  for (let r = 0; r < repeat; r++) {
    if (r > 0) pos += repeatGap;
    tones.forEach((t, i) => {
      if (i > 0) pos += frameGap;
      out.set(t, pos);
      pos += t.length;
    });
  }
  let peak = 0;
  for (const s of out) peak = Math.max(peak, Math.abs(s));
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i] * TARGET_PEAK) / peak;
  return out;
}

/** Feeds samples to ggwave in small chunks, like a live microphone, and returns every payload found. */
export async function decodeSamples(samples: Float32Array): Promise<Uint8Array[]> {
  const { gg, instance, samplesPerFrame } = await ggwave();
  const found: Uint8Array[] = [];
  for (let i = 0; i < samples.length; i += samplesPerFrame) {
    const chunk = samples.slice(i, i + samplesPerFrame);
    const res = gg.decode(instance, new Int8Array(chunk.buffer));
    if (res.length > 0) found.push(Uint8Array.from(res, (b) => b & 0xff));
  }
  return found;
}

export function seconds(samples: Float32Array) {
  return samples.length / SAMPLE_RATE;
}
