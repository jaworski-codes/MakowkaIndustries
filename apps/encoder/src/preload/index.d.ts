import type { RegionState } from '@fala/protocol';

export {};

type Failure = { ok: false; reason: string };

export type OnAir = { messageId: number; issuedAt: number; validUntil: number; frames: number; clockBehind: boolean; forged: boolean };

export type PreparedBroadcast = { ok: true; onAir: OnAir; samples: Float32Array; sampleRate: number } | Failure;

declare global {
  interface Window {
    fala: {
      platform: string;
      keyStatus: () => Promise<boolean>;
      unlockKey: (password: string) => Promise<{ ok: true } | Failure>;
      lockKey: () => Promise<void>;
      keyForged: () => Promise<boolean>;
      setKeyForged: (on: boolean) => Promise<boolean>;
      prepareBroadcast: (state: RegionState, validMinutes: number) => Promise<PreparedBroadcast>;
    };
  }
}
