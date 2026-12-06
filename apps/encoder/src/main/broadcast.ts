import type { RegionState } from '@fala/protocol';
import { DEFAULT_VALID_MINUTES, type SignResult, type ValidMinutes } from './signer';

/** BHL-88: sign again when less than this is left of the validity window. */
export const RESIGN_BEFORE_S = 15 * 60;

/** A 15-minute message would be re-signed on every check with the fixed margin, so short ones get a quarter of their validity. */
export const resignBefore = (validMinutes: ValidMinutes) => Math.min(RESIGN_BEFORE_S, (validMinutes * 60) / 4);

export type OnAir = {
  messageId: number;
  issuedAt: number;
  validUntil: number;
  frames: number;
  clockBehind: boolean;
};

export type PrepareResult = { ok: true; onAir: OnAir; samples: Float32Array } | { ok: false; reason: string };

type Options = {
  sign: (state: RegionState, validMinutes: ValidMinutes) => Promise<SignResult>;
  toSamples: (frames: readonly Uint8Array[]) => Promise<Float32Array>;
  now?: () => number;
};

// Keeps the signed message for the state on air, so repeating it never signs again (each sign uses up a message ID).
export function createBroadcaster({ sign, toSamples, now = () => Date.now() / 1000 }: Options) {
  let current: { key: string; onAir: OnAir; samples: Float32Array } | null = null;

  async function prepare(state: RegionState, validMinutes: ValidMinutes = DEFAULT_VALID_MINUTES): Promise<PrepareResult> {
    const key = JSON.stringify({ state, validMinutes });
    if (current && current.key === key && current.onAir.validUntil - now() >= resignBefore(validMinutes)) {
      return { ok: true, onAir: current.onAir, samples: current.samples };
    }
    current = null;
    const r = await sign(state, validMinutes);
    if (!r.ok) return r;
    let samples: Float32Array;
    try {
      samples = await toSamples(r.frames);
    } catch (e) {
      return { ok: false, reason: `Nie da się zamienić ramek na dźwięk: ${(e as Error).message}` };
    }
    const onAir: OnAir = {
      messageId: r.messageId,
      issuedAt: r.issuedAt,
      validUntil: r.validUntil,
      frames: r.frames.length,
      clockBehind: r.clockBehind,
    };
    current = { key, onAir, samples };
    return { ok: true, onAir, samples };
  }

  // Serial like the signer: two prepares in flight would sign the same state twice, and a forget must not
  // land before a prepare that is still signing.
  let queue: Promise<unknown> = Promise.resolve();
  function serial<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
    return (...args) => {
      const run = queue.then(() => fn(...args));
      queue = run.catch(() => {});
      return run;
    };
  }

  return {
    prepare: serial(prepare),
    forget: serial(async () => {
      current = null;
    }),
  };
}
