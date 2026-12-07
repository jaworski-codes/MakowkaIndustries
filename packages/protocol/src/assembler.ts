import type { Header } from './auth';
import { parseFrame } from './frame';

export const BUFFER_TTL_S = 300;
export const MAX_BUFFERS = 64;

export interface AssembledMessage {
  header: Header;
  body: Uint8Array; // content ‖ footer, ready for verify()
}

interface Buffer {
  header: Header;
  count: number;
  chunks: (Uint8Array | undefined)[];
  touched: number;
}

/**
 * Joins frames from any repeat of a broadcast (SPEC "Receiving" steps 1–3).
 * Frame numbers are unsigned: a tampered number only produces a wrong join, which verify() rejects (T9).
 */
export class Assembler {
  private buffers = new Map<string, Buffer>();

  /** `now` in unix seconds. Returns a message once all frames 1..count are present. Never throws. */
  push(bytes: Uint8Array, now: number): AssembledMessage | undefined {
    this.expire(now);
    const parsed = parseFrame(bytes);
    if (!parsed.ok) return undefined;
    const { header, nr, count, data } = parsed.frame;

    const key = `${header.versionType}:${header.messageId}:${count}`;
    let buf = this.buffers.get(key);
    if (!buf) {
      if (this.buffers.size >= MAX_BUFFERS) this.dropOldest();
      buf = { header, count, chunks: new Array(count).fill(undefined), touched: now };
      this.buffers.set(key, buf);
    }
    buf.chunks[nr - 1] = data;
    buf.touched = now;
    if (buf.chunks.some((c) => c === undefined)) return undefined;

    this.buffers.delete(key);
    const chunks = buf.chunks as Uint8Array[];
    const body = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
    let at = 0;
    for (const c of chunks) {
      body.set(c, at);
      at += c.length;
    }
    return { header: buf.header, body };
  }

  get pending(): number {
    return this.buffers.size;
  }

  private dropOldest(): void {
    let oldest: [string, Buffer] | undefined;
    for (const e of this.buffers) if (!oldest || e[1].touched < oldest[1].touched) oldest = e;
    if (oldest) this.buffers.delete(oldest[0]);
  }

  private expire(now: number): void {
    for (const [k, b] of this.buffers) if (now - b.touched > BUFFER_TTL_S) this.buffers.delete(k);
  }
}
