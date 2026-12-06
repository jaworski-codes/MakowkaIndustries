import type { RegionState } from '@fala/protocol';

export {};

type Failure = { ok: false; reason: string };

export type SignSummary =
  | { ok: true; messageId: number; issuedAt: number; validUntil: number; frames: number; clockBehind: boolean }
  | Failure;

declare global {
  interface Window {
    fala: {
      platform: string;
      keyStatus: () => Promise<boolean>;
      unlockKey: (password: string) => Promise<{ ok: true } | Failure>;
      lockKey: () => Promise<void>;
      signBroadcast: (state: RegionState) => Promise<SignSummary>;
    };
  }
}
