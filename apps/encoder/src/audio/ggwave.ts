import factory, { type GgwaveModule } from 'ggwave';

export const SAMPLE_RATE = 48_000;
/** SPEC "Broadcasting": silence between frames. */
export const FRAME_GAP_S = 0.1;
/** ggwave variable-length payload limit; equals the SPEC max frame size. */
export const MAX_FRAME_LEN = 140;
const VOLUME = 50;

let loaded: Promise<GgwaveModule> | undefined;

function load(): Promise<GgwaveModule> {
  // The JS binding printf()s on every encode; drop it.
  loaded ??= factory({ print: () => {}, printErr: () => {} }).then((g) => {
    g.disableLog();
    return g;
  });
  return loaded;
}

function withInstance<T>(g: GgwaveModule, fn: (instance: number) => T): T {
  const p = g.getDefaultParameters();
  p.sampleRateInp = SAMPLE_RATE;
  p.sampleRateOut = SAMPLE_RATE;
  p.sampleFormatInp = g.SampleFormat.GGWAVE_SAMPLE_FORMAT_F32;
  p.sampleFormatOut = g.SampleFormat.GGWAVE_SAMPLE_FORMAT_F32;
  const instance = g.init(p);
  try {
    return fn(instance);
  } finally {
    g.free(instance);
  }
}

/** One ggwave `audible-fastest` transmission per frame, `gapS` of silence between them. Mono f32 at SAMPLE_RATE. */
export async function framesToSamples(frames: readonly Uint8Array[], gapS = FRAME_GAP_S): Promise<Float32Array> {
  const g = await load();
  const waves = withInstance(g, (instance) =>
    frames.map((frame, i) => {
      if (frame.length === 0 || frame.length > MAX_FRAME_LEN) {
        throw new RangeError(`frame ${i + 1}: ${frame.length} B, ggwave takes 1..${MAX_FRAME_LEN} B`);
      }
      const raw = g.encode(instance, frame, g.ProtocolId.GGWAVE_PROTOCOL_AUDIBLE_FASTEST, VOLUME);
      if (raw.length === 0) throw new Error(`frame ${i + 1}: ggwave encode failed`);
      // `raw` views a buffer inside wasm memory that the next encode overwrites: copy it out.
      return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    }),
  );
  const gap = Math.round(gapS * SAMPLE_RATE);
  const out = new Float32Array(waves.reduce((n, w) => n + w.length, 0) + gap * Math.max(0, waves.length - 1));
  let at = 0;
  for (const w of waves) {
    out.set(w, at);
    at += w.length + gap;
  }
  return out;
}

/** Feeds audio to ggwave the way a microphone would (1024-sample chunks) and returns every payload it hears. */
export async function decodeSamples(samples: Float32Array, sampleRate = SAMPLE_RATE): Promise<Uint8Array[]> {
  const g = await load();
  // ggwave's own input resampler hears nothing at 44.1/22.05 kHz (works at 32/48/96 kHz), so always feed it 48 kHz.
  const input = sampleRate === SAMPLE_RATE ? samples : resample(samples, sampleRate, SAMPLE_RATE);
  return withInstance(g, (instance) => {
    const chunk = g.getDefaultParameters().samplesPerFrame;
    const found: Uint8Array[] = [];
    for (let at = 0; at < input.length; at += chunk) {
      const part = input.slice(at, at + chunk);
      const res = g.decode(instance, new Uint8Array(part.buffer));
      if (res.length > 0) found.push(new Uint8Array(res.buffer.slice(res.byteOffset, res.byteOffset + res.byteLength)));
    }
    return found;
  });
}

function resample(x: Float32Array, from: number, to: number): Float32Array {
  const out = new Float32Array(Math.floor((x.length * to) / from));
  for (let i = 0; i < out.length; i++) {
    const p = (i * from) / to;
    const k = Math.floor(p);
    const t = p - k;
    out[i] = x[k] * (1 - t) + (x[k + 1] ?? 0) * t;
  }
  return out;
}
