import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

/** 16-bit PCM mono WAV. */
export function writeWav(path: string, samples: Float32Array, sampleRate: number) {
  const data = samples.length * 2;
  const b = Buffer.alloc(44 + data);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(data, 40);
  samples.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  writeFileSync(path, b);
}

/** Reads a 16-bit PCM mono WAV written by writeWav (or any simple one). */
export function readWav(path: string): { samples: Float32Array; sampleRate: number } {
  const b = readFileSync(path);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${path} is not a WAV file`);
  let off = 12, sampleRate = 0, bits = 0, channels = 0;
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4);
    const size = b.readUInt32LE(off + 4);
    if (id === 'fmt ') { channels = b.readUInt16LE(off + 10); sampleRate = b.readUInt32LE(off + 12); bits = b.readUInt16LE(off + 22); }
    if (id === 'data') {
      if (bits !== 16 || channels !== 1) throw new Error(`${path}: only 16-bit mono WAV is supported`);
      const n = size / 2;
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) samples[i] = b.readInt16LE(off + 8 + i * 2) / 32768;
      return { samples, sampleRate };
    }
    off += 8 + size + (size % 2);
  }
  throw new Error(`${path}: no data chunk`);
}

/** Plays a WAV with the system player and waits until it ends. */
export function play(path: string) {
  const cmd =
    process.platform === 'darwin' ? ['afplay', [path]] :
    process.platform === 'win32' ? ['powershell', ['-NoProfile', '-Command', `(New-Object Media.SoundPlayer '${path.replace(/'/g, "''")}').PlaySync()`]] :
    ['aplay', ['-q', path]];
  const r = spawnSync(cmd[0] as string, cmd[1] as string[], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`player ${cmd[0]} failed (exit ${r.status})`);
}
