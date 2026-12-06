/** Mono 16-bit PCM WAV. */
export function toWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(out.buffer);
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ascii(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s)) * 0x7fff), true));
  return out;
}

/** Reads PCM 16/24/32-bit or float 32-bit WAV (e.g. a phone or QuickTime recording); keeps the first channel. */
export function fromWav(bytes: Uint8Array): { samples: Float32Array; sampleRate: number } {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV file');

  let fmt: { format: number; channels: number; sampleRate: number; bits: number } | undefined;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const id = tag(at);
    const size = v.getUint32(at + 4, true);
    const body = at + 8;
    if (id === 'fmt ') {
      let format = v.getUint16(body, true);
      if (format === 0xfffe) format = v.getUint16(body + 24, true); // WAVE_FORMAT_EXTENSIBLE: subformat GUID starts with the tag
      fmt = { format, channels: v.getUint16(body + 2, true), sampleRate: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };
    } else if (id === 'data') {
      if (!fmt) throw new Error('WAV data before fmt chunk');
      const { format, channels, sampleRate, bits } = fmt;
      const step = (bits / 8) * channels;
      const n = Math.floor(Math.min(size, bytes.length - body) / step);
      const read = sampleReader(v, format, bits);
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) samples[i] = read(body + i * step);
      return { samples, sampleRate };
    }
    at = body + size + (size % 2);
  }
  throw new Error('WAV has no data chunk');
}

function sampleReader(v: DataView, format: number, bits: number): (at: number) => number {
  if (format === 3 && bits === 32) return (at) => v.getFloat32(at, true);
  if (format === 1 && bits === 16) return (at) => v.getInt16(at, true) / 0x8000;
  if (format === 1 && bits === 24) return (at) => ((v.getUint8(at) | (v.getUint8(at + 1) << 8) | (v.getInt8(at + 2) << 16)) / 0x800000);
  if (format === 1 && bits === 32) return (at) => v.getInt32(at, true) / 0x80000000;
  throw new Error(`unsupported WAV format ${format}, ${bits} bit`);
}
